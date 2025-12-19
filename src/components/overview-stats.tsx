import React, { useState, useEffect } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from './ui/card'
import { Badge } from './ui/badge'
import { Button } from './ui/button'
import { 
  FileText, 
  Clock, 
  AlertTriangle, 
  CheckCircle,
  Users,
  TrendingUp,
  TrendingDown,
  Shield,
  Plus,
  ClipboardCheck,
  Phone,
  XCircle,
  Eye
} from 'lucide-react'
import { PieChart, Pie, Cell, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts'

interface UserProfile {
  id: string
  name: string
  email: string
  role: string
}

interface OverviewStatsProps {
  accessToken: string
  userProfile: UserProfile | null
  onTabChange: (tab: string) => void
}

interface Stats {
  totalIncidents: number
  pendingIncidents: number
  resolvedIncidents: number
  thisMonthIncidents: number
  criticalOpen: number
  totalUsers: number
  monthlyTrend: number
}

interface RecentIncident {
  id: string
  title: string
  type: string
  severity: string
  status: string
  date: string
  reporter_name?: string
}

export function OverviewStats({ accessToken, userProfile, onTabChange }: OverviewStatsProps) {
  const [stats, setStats] = useState<Stats>({
    totalIncidents: 0,
    pendingIncidents: 0,
    resolvedIncidents: 0,
    thisMonthIncidents: 0,
    criticalOpen: 0,
    totalUsers: 0,
    monthlyTrend: 0
  })
  const [recentIncidents, setRecentIncidents] = useState<RecentIncident[]>([])
  const [severityData, setSeverityData] = useState<any[]>([])
  const [typeData, setTypeData] = useState<any[]>([])
  const [loading, setLoading] = useState(true)

  const isAdmin = userProfile?.role === 'moderator' || userProfile?.role === 'chief_moderator'

  useEffect(() => {
    fetchStats()
    fetchRecentIncidents()
    if (isAdmin) {
      fetchAnalyticsData()
    }
  }, [accessToken, isAdmin])

  const fetchStats = async () => {
    try {
      const response = await fetch(`https://${projectId}.supabase.co/functions/v1/make-server-43238c1a/stats`, {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${accessToken}`
        }
      })

      if (response.ok) {
        const result = await response.json()
        setStats(result.stats || stats)
      }
    } catch (err) {
      console.error('Error fetching stats:', err)
    } finally {
      setLoading(false)
    }
  }

  const fetchRecentIncidents = async () => {
    try {
      const response = await fetch(`https://${projectId}.supabase.co/functions/v1/make-server-43238c1a/incidents?limit=5`, {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${accessToken}`
        }
      })

      if (response.ok) {
        const result = await response.json()
        setRecentIncidents(result.incidents || [])
      }
    } catch (err) {
      console.error('Error fetching recent incidents:', err)
    }
  }

  const fetchAnalyticsData = async () => {
    try {
      const response = await fetch(`https://${projectId}.supabase.co/functions/v1/make-server-43238c1a/analytics/overview`, {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${accessToken}`
        }
      })

      if (response.ok) {
        const result = await response.json()
        setSeverityData(result.severityData || [])
        setTypeData(result.typeData || [])
      }
    } catch (err) {
      console.error('Error fetching analytics data:', err)
    }
  }

  const getInitials = (name: string) => {
    return name
      .split(' ')
      .map(word => word.charAt(0))
      .join('')
      .toUpperCase()
      .slice(0, 2)
  }

  const getSeverityColor = (severity: string) => {
    switch (severity.toLowerCase()) {
      case 'critical': return 'bg-red-100 text-red-800 border-red-300'
      case 'high': return 'bg-orange-100 text-orange-800 border-orange-300'
      case 'medium': return 'bg-yellow-100 text-yellow-800 border-yellow-300'
      case 'low': return 'bg-blue-100 text-blue-800 border-blue-300'
      default: return 'bg-gray-100 text-gray-800 border-gray-300'
    }
  }

  const getStatusColor = (status: string) => {
    switch (status.toLowerCase()) {
      case 'resolved': return 'bg-green-100 text-green-800'
      case 'investigating': return 'bg-blue-100 text-blue-800'
      case 'pending': return 'bg-orange-100 text-orange-800'
      case 'closed': return 'bg-gray-100 text-gray-800'
      default: return 'bg-gray-100 text-gray-800'
    }
  }

  const SEVERITY_COLORS = {
    Critical: '#ef4444',
    High: '#f97316',
    Medium: '#eab308',
    Low: '#3b82f6'
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
          <p className="mt-4 text-gray-600">Loading dashboard...</p>
        </div>
      </div>
    )
  }

  // Regular User View
  if (!isAdmin) {
    return (
      <div className="space-y-6">
        {/* Welcome Header */}
        <Card className="bg-gradient-to-r from-blue-50 to-indigo-50 border-blue-200">
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-2xl">Welcome back, {userProfile?.name || 'User'}!</h2>
                <p className="text-gray-600 mt-1">Here's your safety dashboard overview</p>
              </div>
              <Shield className="h-12 w-12 text-blue-600 opacity-50" />
            </div>
          </CardContent>
        </Card>

        {/* Quick Stats */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">My Total Reports</CardTitle>
              <FileText className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl">{stats.totalIncidents}</div>
              <p className="text-xs text-muted-foreground">
                All time submissions
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Pending</CardTitle>
              <Clock className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl text-orange-600">{stats.pendingIncidents}</div>
              <p className="text-xs text-muted-foreground">
                Awaiting review
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">Resolved</CardTitle>
              <CheckCircle className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl text-green-600">{stats.resolvedIncidents}</div>
              <p className="text-xs text-muted-foreground">
                Completed reports
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">This Month</CardTitle>
              <AlertTriangle className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl">{stats.thisMonthIncidents}</div>
              <p className="text-xs text-muted-foreground">
                New reports
              </p>
            </CardContent>
          </Card>
        </div>

        {/* Recent Activity and Quick Actions */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Recent Activity */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center space-x-2">
                <Clock className="h-5 w-5" />
                <span>My Recent Reports</span>
              </CardTitle>
              <CardDescription>
                Your latest incident submissions
              </CardDescription>
            </CardHeader>
            <CardContent>
              {recentIncidents.length === 0 ? (
                <div className="text-center py-8">
                  <FileText className="h-12 w-12 text-gray-300 mx-auto mb-3" />
                  <p className="text-gray-600">No reports yet</p>
                  <Button 
                    className="mt-4" 
                    onClick={() => onTabChange('report')}
                  >
                    <Plus className="mr-2 h-4 w-4" />
                    Create First Report
                  </Button>
                </div>
              ) : (
                <div className="space-y-3">
                  {recentIncidents.map((incident) => (
                    <div key={incident.id} className="border rounded-lg p-3 hover:bg-gray-50 cursor-pointer transition-colors">
                      <div className="flex items-start justify-between">
                        <div className="flex-1">
                          <h4 className="font-medium text-sm">{incident.title}</h4>
                          <div className="flex items-center gap-2 mt-2">
                            <Badge variant="outline" className={getSeverityColor(incident.severity)}>
                              {incident.severity}
                            </Badge>
                            <Badge variant="outline" className={getStatusColor(incident.status)}>
                              {incident.status}
                            </Badge>
                          </div>
                          <p className="text-xs text-gray-500 mt-2">
                            {new Date(incident.date).toLocaleDateString()}
                          </p>
                        </div>
                      </div>
                    </div>
                  ))}
                  <Button 
                    variant="outline" 
                    className="w-full"
                    onClick={() => onTabChange('incidents')}
                  >
                    View All Reports
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Quick Actions */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center space-x-2">
                <TrendingUp className="h-5 w-5" />
                <span>Quick Actions</span>
              </CardTitle>
              <CardDescription>
                Common tasks and shortcuts
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <Button 
                className="w-full justify-start" 
                onClick={() => onTabChange('report')}
              >
                <Plus className="mr-2 h-4 w-4" />
                New Incident Report
              </Button>
              
              <Button 
                className="w-full justify-start" 
                variant="outline"
                onClick={() => onTabChange('risk')}
              >
                <ClipboardCheck className="mr-2 h-4 w-4" />
                Risk Assessment
              </Button>

              <Button 
                className="w-full justify-start" 
                variant="outline"
                onClick={() => onTabChange('emergency')}
              >
                <Phone className="mr-2 h-4 w-4" />
                Emergency Contacts
              </Button>

              <Button 
                className="w-full justify-start" 
                variant="outline"
                onClick={() => onTabChange('incidents')}
              >
                <Eye className="mr-2 h-4 w-4" />
                View My Reports
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>
    )
  }

  // Admin/Moderator View
  return (
    <div className="space-y-6">
      {/* System Statistics */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Incidents</CardTitle>
            <FileText className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl">{stats.totalIncidents}</div>
            <p className="text-xs text-muted-foreground">
              All time reports
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">This Month</CardTitle>
            <TrendingUp className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl">{stats.thisMonthIncidents}</div>
            <p className="text-xs text-muted-foreground">
              {stats.monthlyTrend >= 0 ? (
                <span className="text-red-600 flex items-center">
                  <TrendingUp className="h-3 w-3 mr-1" />
                  +{stats.monthlyTrend}% from last month
                </span>
              ) : (
                <span className="text-green-600 flex items-center">
                  <TrendingDown className="h-3 w-3 mr-1" />
                  {stats.monthlyTrend}% from last month
                </span>
              )}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Critical Open</CardTitle>
            <AlertTriangle className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl text-red-600">{stats.criticalOpen}</div>
            <p className="text-xs text-muted-foreground">
              Requires immediate attention
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Active Users</CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl">{stats.totalUsers}</div>
            <p className="text-xs text-muted-foreground">
              System users
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Visual Analytics */}
      {(severityData.length > 0 || typeData.length > 0) && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Severity Distribution */}
          {severityData.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle>Incidents by Severity</CardTitle>
                <CardDescription>Distribution of incident severity levels</CardDescription>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={300}>
                  <PieChart>
                    <Pie
                      data={severityData}
                      cx="50%"
                      cy="50%"
                      labelLine={false}
                      label={({ name, percent }) => `${name}: ${(percent * 100).toFixed(0)}%`}
                      outerRadius={80}
                      fill="#8884d8"
                      dataKey="value"
                    >
                      {severityData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={SEVERITY_COLORS[entry.name as keyof typeof SEVERITY_COLORS]} />
                      ))}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          )}

          {/* Type Distribution */}
          {typeData.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle>Incidents by Type (Last 30 Days)</CardTitle>
                <CardDescription>Breakdown of incident categories</CardDescription>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={300}>
                  <BarChart data={typeData}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="name" angle={-45} textAnchor="end" height={100} />
                    <YAxis />
                    <Tooltip />
                    <Bar dataKey="value" fill="#3b82f6" />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          )}
        </div>
      )}

      {/* Recent Incidents and Action Required */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Recent Incidents */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center justify-between">
              <span className="flex items-center space-x-2">
                <FileText className="h-5 w-5" />
                <span>Recent Incidents</span>
              </span>
              <Button 
                variant="outline" 
                size="sm"
                onClick={() => onTabChange('incidents')}
              >
                View All
              </Button>
            </CardTitle>
            <CardDescription>
              Latest incident reports from all users
            </CardDescription>
          </CardHeader>
          <CardContent>
            {recentIncidents.length === 0 ? (
              <div className="text-center py-8">
                <FileText className="h-12 w-12 text-gray-300 mx-auto mb-3" />
                <p className="text-gray-600">No incidents reported yet</p>
              </div>
            ) : (
              <div className="space-y-3">
                {recentIncidents.map((incident) => (
                  <div key={incident.id} className="border rounded-lg p-3 hover:bg-gray-50 cursor-pointer transition-colors">
                    <div className="flex items-start justify-between">
                      <div className="flex-1">
                        <h4 className="font-medium text-sm">{incident.title}</h4>
                        {incident.reporter_name && (
                          <p className="text-xs text-gray-600 mt-1">Reported by: {incident.reporter_name}</p>
                        )}
                        <div className="flex items-center gap-2 mt-2">
                          <Badge variant="outline" className={getSeverityColor(incident.severity)}>
                            {incident.severity}
                          </Badge>
                          <Badge variant="outline" className={getStatusColor(incident.status)}>
                            {incident.status}
                          </Badge>
                          <span className="text-xs text-gray-500">
                            {new Date(incident.date).toLocaleDateString()}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Action Required */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center space-x-2">
              <AlertTriangle className="h-5 w-5 text-orange-600" />
              <span>Action Required</span>
            </CardTitle>
            <CardDescription>
              Incidents requiring attention
            </CardDescription>
          </CardHeader>
          <CardContent>
            {stats.criticalOpen === 0 && stats.pendingIncidents === 0 ? (
              <div className="text-center py-8">
                <CheckCircle className="h-12 w-12 text-green-500 mx-auto mb-3" />
                <p className="text-gray-600">All caught up!</p>
                <p className="text-sm text-gray-500 mt-1">No pending items</p>
              </div>
            ) : (
              <div className="space-y-3">
                {stats.criticalOpen > 0 && (
                  <div className="border-l-4 border-red-500 bg-red-50 p-4 rounded">
                    <div className="flex items-center justify-between">
                      <div>
                        <h4 className="font-medium text-red-900">Critical Incidents Open</h4>
                        <p className="text-sm text-red-700 mt-1">
                          {stats.criticalOpen} critical {stats.criticalOpen === 1 ? 'incident' : 'incidents'} requiring immediate attention
                        </p>
                      </div>
                      <Badge className="bg-red-600 text-white">
                        {stats.criticalOpen}
                      </Badge>
                    </div>
                  </div>
                )}
                
                {stats.pendingIncidents > 0 && (
                  <div className="border-l-4 border-orange-500 bg-orange-50 p-4 rounded">
                    <div className="flex items-center justify-between">
                      <div>
                        <h4 className="font-medium text-orange-900">Pending Review</h4>
                        <p className="text-sm text-orange-700 mt-1">
                          {stats.pendingIncidents} {stats.pendingIncidents === 1 ? 'incident' : 'incidents'} awaiting investigation
                        </p>
                      </div>
                      <Badge className="bg-orange-600 text-white">
                        {stats.pendingIncidents}
                      </Badge>
                    </div>
                  </div>
                )}

                <Button 
                  className="w-full"
                  onClick={() => onTabChange('incidents')}
                >
                  Review All Incidents
                </Button>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}