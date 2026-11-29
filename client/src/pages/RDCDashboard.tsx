import React, { useState, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useLocation } from 'wouter';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Building, Users, FileText, TrendingUp, AlertTriangle, Target, BarChart3, RefreshCw } from 'lucide-react';
import LogoutButton from '@/components/LogoutButton';
import NotificationSystem, { type Notification } from '@/components/NotificationSystem';

// API function to get current user
const getCurrentUser = async (): Promise<{ user: any }> => {
  const response = await fetch('/api/auth/me', {
    credentials: 'include'
  });
  if (!response.ok) {
    throw new Error('Failed to fetch user');
  }
  return response.json();
};

// API function to get RDC dashboard data
const getRDCDashboardData = async (): Promise<any> => {
  const response = await fetch('/api/rdc/dashboard', {
    credentials: 'include'
  });
  if (!response.ok) {
    throw new Error('Failed to fetch RDC dashboard data');
  }
  return response.json();
};

const RDCDashboard: React.FC = () => {
  const [location, navigate] = useLocation();

  const { data: authData, isLoading: authLoading, error: authError } = useQuery({
    queryKey: ['auth', 'me'],
    queryFn: getCurrentUser,
    retry: false,
  });

  const { data: dashboardData, isLoading: dashboardLoading, error: dashboardError, refetch } = useQuery({
    queryKey: ['rdc', 'dashboard'],
    queryFn: getRDCDashboardData,
    enabled: !!authData?.user,
  });

  const user = authData?.user;

  // Redirect if not authenticated or not authorized
  useEffect(() => {
    if (!authLoading && !user) {
      navigate('/login');
      return;
    }

    if (!authLoading && user && !['rdc_manager', 'minister', 'admin', 'super_admin'].includes(user.role)) {
      navigate('/unauthorized');
      return;
    }
  }, [user, authLoading, navigate]);

  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-blue-600 mx-auto"></div>
          <p className="mt-4 text-gray-600">Loading RDC Dashboard...</p>
        </div>
      </div>
    );
  }

  if (authError || !user) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Alert className="max-w-md">
          <AlertTriangle className="h-4 w-4" />
          <AlertDescription>
            Authentication required. Please log in to access the RDC Dashboard.
          </AlertDescription>
        </Alert>
      </div>
    );
  }

  if (!['rdc_manager', 'minister', 'admin', 'super_admin'].includes(user.role)) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Alert className="max-w-md">
          <AlertTriangle className="h-4 w-4" />
          <AlertDescription>
            Access denied. RDC Manager or higher privileges required.
          </AlertDescription>
        </Alert>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white shadow-sm border-b">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <div className="flex items-center space-x-4">
              <Building className="h-8 w-8 text-blue-600" />
              <div>
                <h1 className="text-2xl font-bold text-gray-900">RDC Manager Dashboard</h1>
                <p className="text-sm text-gray-600">
                  {dashboardData?.jurisdiction?.name || 'Regional Development Council'} • {user.role.replace('_', ' ').toUpperCase()}
                </p>
              </div>
            </div>
            <div className="flex items-center space-x-4">
              <NotificationSystem
                userId={user.id}
                onNotificationClick={(notification) => {
                  console.log('Notification clicked:', notification);
                }}
              />
              <LogoutButton />
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto py-6 px-4 sm:px-6 lg:px-8">
        {dashboardLoading ? (
          <div className="flex items-center justify-center py-16">
            <div className="text-center">
              <RefreshCw className="h-8 w-8 animate-spin text-blue-600 mx-auto" />
              <p className="mt-2 text-gray-600">Loading dashboard data...</p>
            </div>
          </div>
        ) : dashboardError ? (
          <Alert className="mb-6">
            <AlertTriangle className="h-4 w-4" />
            <AlertDescription>
              Failed to load dashboard data. Please try refreshing the page.
            </AlertDescription>
          </Alert>
        ) : (
          <>
            {/* Welcome Section */}
            <div className="mb-8">
              <Card>
                <CardContent className="p-6">
                  <div className="flex items-center justify-between">
                    <div>
                      <h2 className="text-xl font-semibold text-gray-900 mb-2">
                        Welcome, {user.fullName}
                      </h2>
                      <p className="text-gray-600 mb-4">
                        Project totals for your region
                      </p>
                      <div className="flex items-center space-x-4 text-sm text-gray-500">
                        <span className="flex items-center">
                          <Building className="h-4 w-4 mr-1" />
                          {dashboardData?.jurisdiction?.name || 'Regional Development Council'}
                        </span>
                        <span className="flex items-center">
                          <Users className="h-4 w-4 mr-1" />
                          {user.role.replace('_', ' ').toUpperCase()}
                        </span>
                      </div>
                    </div>
                    <div className="text-right">
                      <Badge className="bg-purple-100 text-purple-800 text-sm px-3 py-1">
                        {user.role.replace('_', ' ').toUpperCase()}
                      </Badge>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* Quick Stats Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mb-8">
              <Card>
                <CardContent className="p-6">
                  <div className="flex items-center">
                    <div className="flex-shrink-0">
                      <Users className="h-8 w-8 text-blue-600" />
                    </div>
                    <div className="ml-4">
                      <p className="text-sm font-medium text-gray-600">Project Managers</p>
                      <p className="text-2xl font-bold text-gray-900">{dashboardData?.summary?.totalPMs || 0}</p>
                      <p className="text-xs text-gray-500 mt-1">
                        {dashboardData?.summary?.totalProjects || 0} total projects
                      </p>
                    </div>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardContent className="p-6">
                  <div className="flex items-center">
                    <div className="flex-shrink-0">
                      <FileText className="h-8 w-8 text-green-600" />
                    </div>
                    <div className="ml-4">
                      <p className="text-sm font-medium text-gray-600">Active Projects</p>
                      <p className="text-2xl font-bold text-gray-900">{dashboardData?.summary?.activeProjects || 0}</p>
                      <p className="text-xs text-gray-500 mt-1">
                        {dashboardData?.summary?.completedProjects || 0} completed
                      </p>
                    </div>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardContent className="p-6">
                  <div className="flex items-center">
                    <div className="flex-shrink-0">
                      <TrendingUp className="h-8 w-8 text-purple-600" />
                    </div>
                    <div className="ml-4">
                      <p className="text-sm font-medium text-gray-600">Total Budget</p>
                      <p className="text-2xl font-bold text-gray-900">
                        ${(dashboardData?.summary?.totalBudget || 0).toLocaleString()}
                      </p>
                      <p className="text-xs text-gray-500 mt-1">
                        {dashboardData?.summary?.budgetUtilization || 0}% utilized
                      </p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>
          </>
        )}
      </main>

    </div>
  );
};

export default RDCDashboard;
