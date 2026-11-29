import { Router, type Request, type Response, type NextFunction } from "express";
import multer from "multer";
import path from "path";
import fs from "fs";
import crypto from "crypto";
import sharp from "sharp";

const router = Router();

// Resolve project root
const projectRoot = import.meta.dirname.endsWith(path.join("dist", "server"))
  ? path.resolve(import.meta.dirname, "..", "..")
  : path.resolve(import.meta.dirname, "..");

// Tributes and photos live under the project root by default. Point
// MEMORIAL_STORAGE_DIR at a folder outside the app directory so a deploy
// that replaces the app folder cannot wipe them.
const storageRoot = process.env.MEMORIAL_STORAGE_DIR?.trim()
  ? path.resolve(process.env.MEMORIAL_STORAGE_DIR.trim())
  : projectRoot;

// Ensure directories exist
const uploadsDir = path.resolve(storageRoot, "uploads", "memorial");
const dataDir = path.resolve(storageRoot, "data");
fs.mkdirSync(uploadsDir, { recursive: true });
fs.mkdirSync(dataDir, { recursive: true });

const tributesFile = path.join(dataDir, "tributes.json");
const tributesBackupFile = path.join(dataDir, "tributes.backup.json");

const MAX_MESSAGE_LENGTH = 150;
const MAX_NAME_LENGTH = 80;
const PHOTO_NAME_PATTERN = /^tribute-[a-z0-9-]+\.jpg$/;

// Configure multer — use memory storage so we can resize with sharp before saving
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 1 },
  fileFilter: (_req, file, cb) => {
    const allowed = [".jpg", ".jpeg", ".png", ".webp", ".gif"];
    const ext = path.extname(file.originalname).toLowerCase();
    if (allowed.includes(ext)) {
      cb(null, true);
    } else {
      cb(new Error("Only image files are allowed"));
    }
  },
});

// Run multer and turn its errors into a 400 instead of a server error
function uploadPhoto(req: Request, res: Response, next: NextFunction) {
  upload.single("photo")(req, res, (err: unknown) => {
    if (!err) return next();
    const tooLarge = err instanceof multer.MulterError && err.code === "LIMIT_FILE_SIZE";
    res.status(400).json({
      error: tooLarge ? "Photo must be under 5MB" : "Only image files are allowed",
    });
  });
}

// Resize uploaded image to max 1200px wide, convert to JPEG, quality 85
async function processPhoto(buffer: Buffer): Promise<{ filename: string }> {
  const uniqueSuffix = Date.now() + "-" + Math.random().toString(36).slice(2, 9);
  const filename = `tribute-${uniqueSuffix}.jpg`;
  const outPath = path.join(uploadsDir, filename);

  await sharp(buffer)
    .resize({ width: 1200, height: 900, fit: "inside", withoutEnlargement: true })
    .jpeg({ quality: 85 })
    .toFile(outPath);

  return { filename };
}

interface Tribute {
  id: string;
  name: string;
  relationship: string;
  message: string;
  photoUrl: string | null;
  createdAt: string;
  // Tributes saved before moderation existed have no status and count as approved
  status?: "approved" | "pending";
}

function isApproved(tribute: Tribute) {
  return tribute.status !== "pending";
}

// Throws if the file exists but cannot be read, so a damaged file is never
// mistaken for "no tributes" and overwritten by the next save.
function loadTributes(): Tribute[] {
  if (!fs.existsSync(tributesFile)) return [];
  const parsed = JSON.parse(fs.readFileSync(tributesFile, "utf-8"));
  if (!Array.isArray(parsed)) throw new Error("tributes.json does not contain a list");
  return parsed;
}

// Write to a temp file and rename, keeping the previous version as a backup
function saveTributes(tributes: Tribute[]) {
  const tempFile = `${tributesFile}.tmp`;
  fs.writeFileSync(tempFile, JSON.stringify(tributes, null, 2));
  if (fs.existsSync(tributesFile)) fs.copyFileSync(tributesFile, tributesBackupFile);
  fs.renameSync(tempFile, tributesFile);
}

function storageError(res: Response, err: unknown) {
  console.error("Memorial tribute storage error:", err);
  res.status(500).json({ error: "Tributes are temporarily unavailable. Please try again later." });
}

function deletePhoto(photoUrl: string | null) {
  if (!photoUrl) return;
  const filename = path.basename(photoUrl);
  if (!PHOTO_NAME_PATTERN.test(filename)) return;
  fs.rmSync(path.join(uploadsDir, filename), { force: true });
}

// ---- Posting limits -------------------------------------------------------

const CLIENT_WINDOW_MS = 10 * 60 * 1000;
const CLIENT_MAX_POSTS = 3;
const GLOBAL_WINDOW_MS = 60 * 60 * 1000;
const GLOBAL_MAX_POSTS = 40;

const postsByClient = new Map<string, number[]>();
let allPosts: number[] = [];

// The app runs behind the host's web server, so the socket address is the
// local proxy. In that case use the last X-Forwarded-For entry, which is the
// one the proxy added. Returns null when the visitor cannot be told apart.
function clientKey(req: Request): string | null {
  const address = req.socket.remoteAddress || "";
  const isLocalProxy = address === "" || address === "::1" || address.endsWith("127.0.0.1");
  if (!isLocalProxy) return address;

  const header = req.headers["x-forwarded-for"];
  const forwarded = (Array.isArray(header) ? header.join(",") : header || "")
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean);
  return forwarded.pop() || null;
}

function prunePosts(now: number) {
  allPosts = allPosts.filter((time) => now - time < GLOBAL_WINDOW_MS);
  postsByClient.forEach((times, key) => {
    const recent = times.filter((time) => now - time < CLIENT_WINDOW_MS);
    if (recent.length) postsByClient.set(key, recent);
    else postsByClient.delete(key);
  });
}

function limitTributePosts(req: Request, res: Response, next: NextFunction) {
  const now = Date.now();
  prunePosts(now);

  const key = clientKey(req);
  const clientPosts = key ? postsByClient.get(key)?.length || 0 : 0;
  if (clientPosts >= CLIENT_MAX_POSTS || allPosts.length >= GLOBAL_MAX_POSTS) {
    return res.status(429).json({
      error: "Too many tributes have been shared in a short time. Please try again a little later.",
    });
  }
  next();
}

function recordTributePost(req: Request) {
  const now = Date.now();
  allPosts.push(now);
  const key = clientKey(req);
  if (key) postsByClient.set(key, [...(postsByClient.get(key) || []), now]);
}

// ---- Moderation -----------------------------------------------------------

const MIN_ADMIN_TOKEN_LENGTH = 16;

// Moderation is on when MEMORIAL_ADMIN_TOKEN is set: new tributes wait for
// approval, and the token unlocks the approve and remove endpoints.
function adminToken(): string {
  const token = process.env.MEMORIAL_ADMIN_TOKEN?.trim() || "";
  return token.length >= MIN_ADMIN_TOKEN_LENGTH ? token : "";
}

if (process.env.MEMORIAL_ADMIN_TOKEN?.trim() && !adminToken()) {
  console.warn(
    `WARNING: MEMORIAL_ADMIN_TOKEN is shorter than ${MIN_ADMIN_TOKEN_LENGTH} characters and is being ignored. Memorial moderation is off.`
  );
}

function requireModerator(req: Request, res: Response, next: NextFunction) {
  const expected = adminToken();
  if (!expected) {
    return res.status(404).json({ error: "Moderation is not enabled" });
  }
  const given = String(req.headers["x-memorial-admin-token"] || "");
  const digest = (value: string) => crypto.createHash("sha256").update(value).digest();
  if (!crypto.timingSafeEqual(digest(given), digest(expected))) {
    return res.status(401).json({ error: "Invalid moderation token" });
  }
  next();
}

// ---- Public routes --------------------------------------------------------

// GET approved tributes (newest first)
router.get("/api/memorial/tributes", (_req, res) => {
  try {
    const approved = loadTributes()
      .filter(isApproved)
      .map(({ status: _status, ...tribute }) => tribute);
    res.json(approved.reverse());
  } catch (err) {
    storageError(res, err);
  }
});

// POST a new tribute
router.post("/api/memorial/tributes", limitTributePosts, uploadPhoto, async (req, res) => {
  const body = req.body || {};
  const message = typeof body.message === "string" ? body.message.trim() : "";
  const name = typeof body.name === "string" ? body.name.trim() : "";
  const relationship = typeof body.relationship === "string" ? body.relationship.trim() : "";

  if (!message) {
    return res.status(400).json({ error: "A message is required" });
  }
  if (message.length > MAX_MESSAGE_LENGTH) {
    return res.status(400).json({ error: `Caption must be ${MAX_MESSAGE_LENGTH} characters or fewer` });
  }
  if (name.length > MAX_NAME_LENGTH || relationship.length > MAX_NAME_LENGTH) {
    return res.status(400).json({ error: `Name and relationship must be ${MAX_NAME_LENGTH} characters or fewer` });
  }
  if (!req.file) {
    return res.status(400).json({ error: "A photo is required" });
  }

  let photoUrl: string;
  try {
    const { filename } = await processPhoto(req.file.buffer);
    photoUrl = `/api/memorial/photos/${filename}`;
  } catch (err) {
    console.error("Failed to process photo:", err);
    return res.status(400).json({ error: "Failed to process photo. Please try a different image." });
  }

  const pending = Boolean(adminToken());
  const tribute: Tribute = {
    id: `tribute-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    name: name || "Anonymous",
    relationship,
    message,
    photoUrl,
    createdAt: new Date().toISOString(),
    status: pending ? "pending" : "approved",
  };

  try {
    const tributes = loadTributes();
    tributes.push(tribute);
    saveTributes(tributes);
  } catch (err) {
    deletePhoto(photoUrl);
    return storageError(res, err);
  }

  recordTributePost(req);
  res.status(201).json({ ...tribute, pending });
});

// Serve uploaded photos
router.get("/api/memorial/photos/:filename", (req, res) => {
  const filename = req.params.filename;
  // Only names this server generates; blocks paths that reach outside the folder
  if (!PHOTO_NAME_PATTERN.test(filename)) {
    return res.status(404).json({ error: "Photo not found" });
  }
  const filePath = path.join(uploadsDir, filename);
  if (!fs.existsSync(filePath)) {
    return res.status(404).json({ error: "Photo not found" });
  }
  res.sendFile(filePath);
});

// ---- Moderator routes -----------------------------------------------------

// GET every tribute, pending included (newest first)
router.get("/api/memorial/admin/tributes", requireModerator, (_req, res) => {
  try {
    const tributes = loadTributes().map((tribute) => ({
      ...tribute,
      status: isApproved(tribute) ? "approved" : "pending",
    }));
    res.json(tributes.reverse());
  } catch (err) {
    storageError(res, err);
  }
});

// Approve a pending tribute
router.post("/api/memorial/admin/tributes/:id/approve", requireModerator, (req, res) => {
  try {
    const tributes = loadTributes();
    const tribute = tributes.find((item) => item.id === req.params.id);
    if (!tribute) return res.status(404).json({ error: "Tribute not found" });
    tribute.status = "approved";
    saveTributes(tributes);
    res.json(tribute);
  } catch (err) {
    storageError(res, err);
  }
});

// Remove a tribute and its photo
router.delete("/api/memorial/admin/tributes/:id", requireModerator, (req, res) => {
  try {
    const tributes = loadTributes();
    const tribute = tributes.find((item) => item.id === req.params.id);
    if (!tribute) return res.status(404).json({ error: "Tribute not found" });
    saveTributes(tributes.filter((item) => item !== tribute));
    deletePhoto(tribute.photoUrl);
    res.status(204).end();
  } catch (err) {
    storageError(res, err);
  }
});

export default router;
