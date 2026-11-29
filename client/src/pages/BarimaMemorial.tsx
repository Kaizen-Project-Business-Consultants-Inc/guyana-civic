import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Heart, Send, ImagePlus, X, Flame, Clock, MapPin, Users, Feather } from "lucide-react";

// Served from client/public at a fixed URL, which link previews also point at
const coatOfArmsImg = "/coat-of-arms.png";

interface Tribute {
  id: string;
  name: string;
  relationship: string;
  message: string;
  photoUrl: string | null;
  createdAt: string;
}

function TributeCard({ tribute }: { tribute: Tribute }) {
  const date = new Date(tribute.createdAt);
  return (
    <div className="bg-white border border-emerald-100 rounded-xl p-6 shadow-sm transition-all hover:shadow-md hover:border-emerald-200">
      {tribute.photoUrl && (
        <div className="mb-4 rounded-lg overflow-hidden">
          <img
            src={tribute.photoUrl}
            alt="Memorial photo"
            className="w-full max-h-96 object-contain"
          />
        </div>
      )}
      <p className="text-gray-700 leading-relaxed whitespace-pre-wrap mb-4 italic">
        "{tribute.message}"
      </p>
      <div className="flex items-center justify-between text-sm">
        <div>
          <span className="text-emerald-700 font-medium">{tribute.name}</span>
          {tribute.relationship && (
            <span className="text-gray-400 ml-2">— {tribute.relationship}</span>
          )}
        </div>
        <span className="text-gray-400">
          {date.toLocaleDateString("en-GB", {
            day: "numeric",
            month: "short",
            year: "numeric",
          })}
        </span>
      </div>
    </div>
  );
}

function GuyanaFlag({ size = 48 }: { size?: number }) {
  const h = size * 0.6;
  return (
    <svg width={size} height={h} viewBox="0 0 600 360" fill="none">
      <rect width="600" height="360" fill="#009739" />
      <polygon points="0,0 600,180 0,360" fill="#FCD116" />
      <polygon points="0,24 540,180 0,336" fill="#009739" />
      <polygon points="0,0 300,180 0,360" fill="#CE1126" />
      <polygon points="0,24 250,180 0,336" fill="#000000" />
    </svg>
  );
}

const timelineEvents = [
  {
    date: "Date of Tragedy — July 17, 2026",
    title: "The Day the River Fell Silent",
    description:
      "A boat carrying passengers along the Barima River in Region 1 capsized, claiming precious lives and leaving a community in shock.",
  },
  {
    date: "Days Following — July 18–22, 2026",
    title: "Search and Recovery",
    description:
      "Communities along the river came together as search and recovery efforts were carried out with courage and determination.",
  },
  {
    date: "Week of Mourning — July 23–30, 2026",
    title: "A Nation Grieves Together",
    description:
      "Vigils were held across Guyana. Candles were lit in homes, churches, and community centres. The nation stood united in sorrow.",
  },
  {
    date: "Ongoing",
    title: "Remembering Always",
    description:
      "This memorial stands as a lasting tribute — so that every name is spoken, every story is told, and no one is forgotten.",
  },
];

export default function BarimaMemorial() {
  const queryClient = useQueryClient();
  const [name, setName] = useState("");
  const [relationship, setRelationship] = useState("");
  const [message, setMessage] = useState("");
  const [photo, setPhoto] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [awaitingReview, setAwaitingReview] = useState(false);

  const { data: tributes = [], isLoading } = useQuery<Tribute[]>({
    queryKey: ["/api/memorial/tributes"],
    queryFn: async () => {
      const res = await fetch("/api/memorial/tributes");
      if (!res.ok) throw new Error("Failed to load tributes");
      return res.json();
    },
    refetchInterval: 30000,
  });

  const submitMutation = useMutation({
    mutationFn: async () => {
      const formData = new FormData();
      formData.append("name", name);
      formData.append("relationship", relationship);
      formData.append("message", message);
      if (photo) formData.append("photo", photo);

      const res = await fetch("/api/memorial/tributes", {
        method: "POST",
        body: formData,
      });
      if (!res.ok) {
        const body = await res.json().catch(() => null);
        throw new Error(body?.error || "Failed to submit. Please try again.");
      }
      return res.json();
    },
    onSuccess: (saved: { pending?: boolean }) => {
      setAwaitingReview(Boolean(saved.pending));
      queryClient.invalidateQueries({ queryKey: ["/api/memorial/tributes"] });
      setName("");
      setRelationship("");
      setMessage("");
      setPhoto(null);
      setPhotoPreview(null);
      setShowForm(false);
    },
  });

  const handlePhotoSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 5 * 1024 * 1024) {
        alert("Photo must be under 5MB");
        return;
      }
      setPhoto(file);
      const reader = new FileReader();
      reader.onload = () => setPhotoPreview(reader.result as string);
      reader.readAsDataURL(file);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-emerald-50 via-white to-emerald-50/30">

      {/* ===== HERO SECTION ===== */}
      <header className="relative overflow-hidden bg-gradient-to-b from-emerald-900 via-emerald-800 to-emerald-700">
        <div className="absolute inset-0 bg-black/20" />
        {/* Subtle pattern overlay */}
        <div className="absolute inset-0 opacity-5" style={{
          backgroundImage: "radial-gradient(circle at 1px 1px, white 1px, transparent 0)",
          backgroundSize: "40px 40px"
        }} />
        <div className="relative max-w-4xl mx-auto px-4 py-24 md:py-32 text-center">
          <div className="flex justify-center mb-8">
            <div className="relative">
              <Flame className="h-16 w-16 text-yellow-400 animate-pulse" />
              <div className="absolute inset-0 blur-xl bg-yellow-400/20 rounded-full" />
            </div>
          </div>
          <div className="flex justify-center mb-4">
            <GuyanaFlag size={80} />
          </div>
          <p className="text-emerald-300 text-sm tracking-[0.3em] uppercase mb-4 font-medium">
            A Memorial for Guyana
          </p>
          <h1 className="text-4xl md:text-6xl font-bold mb-6 tracking-tight text-white leading-tight">
            In Loving Memory
          </h1>
          <p className="text-xl md:text-2xl text-emerald-100 mb-3 font-light">
            Barima River Boat Tragedy
          </p>
          <p className="text-emerald-200/60 mb-10 flex items-center justify-center gap-2">
            <MapPin className="h-4 w-4" />
            Region 1, Barima-Waini, Guyana
          </p>
          <div className="w-20 h-px bg-yellow-400/40 mx-auto mb-10" />
          <p className="text-emerald-100/70 max-w-2xl mx-auto leading-relaxed text-lg font-light mb-10">
            They were mothers, fathers, children, neighbours, and friends.
            They were loved. They are remembered. They will never be forgotten.
          </p>
          <div className="max-w-xl mx-auto bg-white/10 border border-white/15 rounded-xl px-6 py-5 text-sm text-emerald-100/80 leading-relaxed">
            <p className="font-medium text-white mb-2">A Place for Remembrance Only</p>
            <p>
              This site exists solely to honour the memory of those we lost.
              It is not a space for politics, blame, or debate. We kindly ask
              all visitors to keep tributes respectful, personal, and focused
              on remembrance. Let us grieve together with dignity.
            </p>
          </div>
        </div>
      </header>

      {/* ===== GENTLE RETELLING ===== */}
      <section className="py-20 px-4">
        <div className="max-w-3xl mx-auto text-center">
          <Feather className="h-8 w-8 text-emerald-300 mx-auto mb-6" />
          <h2 className="text-2xl md:text-3xl font-semibold text-gray-800 mb-8">
            What Happened on the Barima
          </h2>
          <div className="space-y-6 text-gray-600 leading-relaxed text-lg font-light">
            <p>
              On the night of July 17, 2026, the MV Barima left Georgetown on its usual
              journey to Port Kaituma — a trip families, workers, and children take every
              day. But as the ferry approached the Atlantic waters near Iron Punt, off the
              Pomeroon coast, the sea turned unforgiving.
            </p>
            <p>
              In the darkness, the vessel began to list. Moments later, it capsized in
              the rough waves, sending everyone aboard into the water. A distress signal
              was sent at 11:01 p.m., sparking a massive rescue effort that stretched
              through the night.
            </p>
            <p>
              Lives were lost. Families were broken. Communities across Guyana were left
              grieving — united in shock, sorrow, and love for those who never made it home.
            </p>
            <p className="text-gray-700 font-normal italic mt-4">
              This memorial stands for them.<br />
              So their names are remembered.<br />
              So their stories remain.<br />
              So their light stays with us.
            </p>
          </div>
        </div>
      </section>

      {/* TODO: "A Nation in Mourning" section - add back when real content is available */}

      {/* ===== TIMELINE OF REMEMBRANCE ===== */}
      <section className="py-20 px-4">
        <div className="max-w-3xl mx-auto">
          <div className="text-center mb-16">
            <Clock className="h-8 w-8 text-emerald-400 mx-auto mb-6" />
            <h2 className="text-2xl md:text-3xl font-semibold text-gray-800 mb-3">
              Timeline of Remembrance
            </h2>
            <p className="text-gray-500 font-light">
              Moments that marked a nation's grief and resilience
            </p>
          </div>
          <div className="relative">
            {/* Timeline line */}
            <div className="absolute left-4 md:left-1/2 top-0 bottom-0 w-px bg-emerald-200 transform md:-translate-x-px" />

            {timelineEvents.map((event, index) => (
              <div
                key={index}
                className={`relative flex flex-col md:flex-row items-start mb-12 last:mb-0 ${
                  index % 2 === 0 ? "md:flex-row" : "md:flex-row-reverse"
                }`}
              >
                {/* Dot */}
                <div className="absolute left-4 md:left-1/2 w-3 h-3 bg-emerald-500 rounded-full transform -translate-x-1.5 md:-translate-x-1.5 mt-2 ring-4 ring-emerald-50 z-10" />

                {/* Content */}
                <div className={`ml-12 md:ml-0 md:w-1/2 ${
                  index % 2 === 0 ? "md:pr-12 md:text-right" : "md:pl-12"
                }`}>
                  <span className="text-sm text-emerald-600 font-medium">{event.date}</span>
                  <h3 className="text-lg font-semibold text-gray-800 mt-1 mb-2">{event.title}</h3>
                  <p className="text-gray-600 font-light leading-relaxed">{event.description}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ===== TRIBUTE SECTION ===== */}
      <section className="py-20 px-4 bg-gradient-to-b from-white to-emerald-50/50" id="tributes">
        <div className="max-w-4xl mx-auto">
          <div className="text-center mb-12">
            <Heart className="h-8 w-8 text-emerald-500 mx-auto mb-6" />
            <h2 className="text-2xl md:text-3xl font-semibold text-gray-800 mb-3">
              Tributes from the Heart
            </h2>
            <p className="text-gray-500 font-light max-w-xl mx-auto">
              A space for the people of Guyana to share memories, prayers,
              and words of comfort. Every tribute is a thread in the fabric
              of remembrance.
            </p>
          </div>

          {/* Share tribute button / form */}
          <div className="mb-12">
            {awaitingReview && !showForm && (
              <p className="mb-6 rounded-xl border border-emerald-200 bg-emerald-50 px-6 py-4 text-center text-emerald-800">
                Thank you. Your tribute has been received and will appear here once it has been reviewed.
              </p>
            )}
            {!showForm ? (
              <button
                onClick={() => { setAwaitingReview(false); setShowForm(true); }}
                className="w-full py-6 rounded-xl bg-emerald-600 text-white
                           hover:bg-emerald-700 shadow-lg hover:shadow-xl
                           transition-all flex items-center justify-center gap-3 text-lg font-medium
                           ring-2 ring-emerald-300 ring-offset-2 animate-pulse hover:animate-none"
              >
                <Heart className="h-6 w-6 fill-current" />
                Light a Candle — Share Your Tribute
              </button>
            ) : (
              <div className="bg-white border border-emerald-100 rounded-xl p-6 md:p-8 shadow-sm">
                <div className="flex items-center justify-between mb-6">
                  <h3 className="text-xl font-semibold text-gray-800 flex items-center gap-2">
                    <Flame className="h-5 w-5 text-yellow-500" />
                    Share Your Tribute
                  </h3>
                  <button
                    onClick={() => setShowForm(false)}
                    className="text-gray-400 hover:text-gray-600"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>

                <p className="text-gray-500 text-sm mb-6 font-light">
                  Share a photo — of a loved one, a candle, flowers, or a place that holds meaning.
                  Add a short caption to go with it.
                </p>

                <div className="space-y-4">
                  {/* Photo upload — required */}
                  <div>
                    <label className="block text-sm text-gray-500 mb-1">
                      Photo <span className="text-emerald-600">*</span>
                    </label>
                    {photoPreview ? (
                      <div className="relative inline-block">
                        <img
                          src={photoPreview}
                          alt="Preview"
                          className="h-40 rounded-lg object-cover"
                        />
                        <button
                          onClick={() => {
                            setPhoto(null);
                            setPhotoPreview(null);
                          }}
                          className="absolute -top-2 -right-2 bg-red-500 rounded-full p-1 text-white"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </div>
                    ) : (
                      <label className="flex flex-col items-center justify-center gap-3 py-8
                                        border-2 border-dashed border-gray-200 rounded-lg
                                        text-gray-400 hover:text-emerald-600 hover:border-emerald-300
                                        cursor-pointer transition-colors">
                        <ImagePlus className="h-8 w-8" />
                        <span className="text-sm">Click to upload a photo</span>
                        <span className="text-xs text-gray-300">JPG, PNG, WEBP — max 5MB, best at 800×600 or larger</span>
                        <input
                          type="file"
                          accept="image/*"
                          onChange={handlePhotoSelect}
                          className="hidden"
                        />
                      </label>
                    )}
                  </div>

                  <div>
                    <label className="block text-sm text-gray-500 mb-1">
                      Short Caption <span className="text-emerald-600">*</span>
                      <span className="text-gray-300 ml-2">({message.length}/150)</span>
                    </label>
                    <input
                      type="text"
                      value={message}
                      onChange={(e) => { if (e.target.value.length <= 150) setMessage(e.target.value); }}
                      placeholder="e.g. Rest in peace, you will always be in our hearts."
                      className="w-full bg-gray-50 border border-gray-200 rounded-lg px-4 py-2.5
                                 text-gray-800 placeholder:text-gray-400 focus:outline-none focus:border-emerald-400"
                    />
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm text-gray-500 mb-1">
                        Your Name (optional)
                      </label>
                      <input
                        type="text"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="Anonymous"
                        className="w-full bg-gray-50 border border-gray-200 rounded-lg px-4 py-2.5
                                   text-gray-800 placeholder:text-gray-400 focus:outline-none focus:border-emerald-400"
                      />
                    </div>
                    <div>
                      <label className="block text-sm text-gray-500 mb-1">
                        Relationship (optional)
                      </label>
                      <input
                        type="text"
                        value={relationship}
                        onChange={(e) => setRelationship(e.target.value)}
                        placeholder="e.g. Family, Friend, Community Member"
                        className="w-full bg-gray-50 border border-gray-200 rounded-lg px-4 py-2.5
                                   text-gray-800 placeholder:text-gray-400 focus:outline-none focus:border-emerald-400"
                      />
                    </div>
                  </div>

                  <div className="flex justify-end pt-2">
                    <button
                      onClick={() => submitMutation.mutate()}
                      disabled={!photo || !message.trim() || submitMutation.isPending}
                      className="bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 disabled:cursor-not-allowed
                                 text-white font-semibold px-6 py-2.5 rounded-lg flex items-center gap-2 transition-colors"
                    >
                      <Send className="h-4 w-4" />
                      {submitMutation.isPending ? "Submitting..." : "Submit Tribute"}
                    </button>
                  </div>

                  {submitMutation.isError && (
                    <p className="text-red-400 text-sm">
                      {submitMutation.error.message}
                    </p>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Tribute count */}
          {tributes.length > 0 && (
            <p className="text-center text-gray-400 text-sm mb-8">
              {tributes.length} tribute{tributes.length !== 1 ? "s" : ""} shared by the people of Guyana
            </p>
          )}

          {/* Tributes wall */}
          {isLoading ? (
            <div className="text-center text-gray-400 py-12">
              Loading tributes...
            </div>
          ) : tributes.length === 0 ? (
            <div className="text-center py-16">
              <Flame className="h-10 w-10 text-emerald-300 mx-auto mb-4" />
              <p className="text-gray-400 font-light">
                Be the first to light a candle and share a tribute.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {tributes.map((tribute) => (
                <TributeCard key={tribute.id} tribute={tribute} />
              ))}
            </div>
          )}
        </div>
      </section>

      {/* ===== CLOSING MESSAGE ===== */}
      <section className="py-24 px-4 bg-emerald-900 text-white text-center">
        <div className="max-w-3xl mx-auto">
          <div className="flex justify-center mb-8">
            <div className="relative">
              <Flame className="h-12 w-12 text-yellow-400 animate-pulse" />
              <div className="absolute inset-0 blur-xl bg-yellow-400/20 rounded-full" />
            </div>
          </div>
          <h2 className="text-2xl md:text-3xl font-semibold mb-6">
            Until We Meet Again
          </h2>
          <p className="text-emerald-100/70 leading-relaxed text-lg font-light mb-8">
            The waters of the Barima still flow, carrying with them the memory
            of those we have lost. Though they are no longer with us in body,
            they remain with us in spirit — in every story we tell, in every
            prayer we whisper, in every candle we light.
          </p>
          <p className="text-emerald-100/50 font-light mb-10">
            May they rest in eternal peace. May their families find comfort.
            May Guyana never forget.
          </p>
          <div className="flex justify-center mb-6">
            <img src={coatOfArmsImg} alt="Coat of Arms of Guyana" className="h-32 w-auto" />
          </div>
          <div className="flex items-center justify-center gap-2 text-yellow-400/60 text-sm">
            <Flame className="h-4 w-4" />
            <span>This flame burns in their honour</span>
            <Flame className="h-4 w-4" />
          </div>
        </div>
      </section>

      {/* ===== FOOTER ===== */}
      <footer className="bg-emerald-950 py-8 text-center text-emerald-400/40 text-sm">
        <p className="mb-2">
          A tribute by the people of Guyana, for the people of Guyana.
        </p>
        <p className="mb-3 text-emerald-400/35">
          Created and maintained by <span className="text-emerald-400/50">Michael Annamunthodo</span>
        </p>
        <p className="mb-3">
          Contact: <a href="mailto:kpbcma@gmail.com" className="text-emerald-400/50 hover:text-emerald-300 underline underline-offset-2">kpbcma@gmail.com</a>
        </p>
        <p className="text-emerald-400/25">
          barima.reimagine-guyana.com
        </p>
      </footer>
    </div>
  );
}
