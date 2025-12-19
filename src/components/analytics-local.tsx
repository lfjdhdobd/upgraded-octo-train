import React, { useState, useEffect } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from './ui/card'
import { Badge } from './ui/badge'
import { Progress } from './ui/progress'
import { Alert, AlertDescription } from './ui/alert'
import { supabase } from '../lib/supabaseClient'
import { getSessionSafe } from '../utils/supabase-session'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './ui/select'
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  AreaChart,
  Area,
  LineChart,
  Line
} from 'recharts'
import {
  TrendingUp,
  AlertTriangle,
  CheckCircle,
  Shield,
  BarChart3,
  Target,
  Activity,
  Clock,
  Filter,
  XCircle,
  ChevronDown,
  ChevronUp,
  Megaphone,
  Award,
  Download,
  FileText,
  FileSpreadsheet,
  Brain,
  CheckCircle2,
  MapPin,
  Layers
} from 'lucide-react'
import { Button } from './ui/button'
import jsPDF from 'jspdf'
import autoTable from 'jspdf-autotable'

// --- Interfaces ---

interface AnalyticsProps {
  userId: string
  userRole: string
  userDepartment?: string
}

interface KPIStats {
  daysSinceLastMajor: number
  totalIncidents: number
  resolutionRate: number
  avgResolutionTime: string // Display string like "2.5 jours"
  nearMissCount: number
  majorIncidentCount: number
  safetyScore: number
}

interface ChartData {
  name: string
  value: number
  color?: string
  fill?: string
}

interface TrendData {
  date: string
  count: number
}

interface RecurrenceAlert {
  department: string
  type: string
  count: number
}

// --- Constants ---

export function AnalyticsLocal({ userId, userRole, userDepartment }: AnalyticsProps) {
  const [loading, setLoading] = useState(true)
  const [incidents, setIncidents] = useState<any[]>([])

  // Filters State
  const [deptFilter, setDeptFilter] = useState<string>('all')
  const [severityFilter, setSeverityFilter] = useState<string>('all')
  const [typeFilter, setTypeFilter] = useState<string>('all')

  const [uniqueDepts, setUniqueDepts] = useState<string[]>([])
  const [uniqueTypes, setUniqueTypes] = useState<string[]>([])

  const [kpi, setKpi] = useState<KPIStats>({
    daysSinceLastMajor: 0,
    totalIncidents: 0,
    resolutionRate: 0,
    avgResolutionTime: '0j',
    nearMissCount: 0,
    majorIncidentCount: 0,
    safetyScore: 100
  })

  const [pyramidData, setPyramidData] = useState<ChartData[]>([])
  const [trendData, setTrendData] = useState<TrendData[]>([])
  const [locationData, setLocationData] = useState<ChartData[]>([])
  const [timeOfDayData, setTimeOfDayData] = useState<ChartData[]>([])
  const [statusFunnelData, setStatusFunnelData] = useState<ChartData[]>([])
  const [recurrenceAlerts, setRecurrenceAlerts] = useState<RecurrenceAlert[]>([])

  const [showFilters, setShowFilters] = useState(false)

  // Initial Fetch & Realtime Subscription
  useEffect(() => {
    fetchIncidents()

    const subscription = supabase
      .channel('analytics-incidents')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'incidents' }, () => {
        fetchIncidents()
      })
      .subscribe()

    return () => {
      subscription.unsubscribe()
    }
  }, [userId, userRole])

  // Recalculate on Filter Change
  useEffect(() => {
    if (incidents.length > 0) {
      calculateAnalytics(incidents)
    } else {
      // Even if empty, run calculation to reset charts to 0
      calculateAnalytics([])
    }
  }, [incidents, deptFilter, severityFilter, typeFilter])

  const fetchIncidents = async () => {
    try {
      setLoading(true)

      const { data: rawData, error } = await supabase
        .from('incidents')
        .select('*')
        .order('created_at', { ascending: false })

      if (error) throw error
      const fetchedIncidents = rawData || []
      setIncidents(fetchedIncidents)

      // Extract unique values for filters
      const depts = Array.from(new Set(fetchedIncidents.map(i => i.department || 'Non spécifié').filter(Boolean))) as string[];
      const types = Array.from(new Set(fetchedIncidents.map(i => i.incident_type).filter(Boolean))) as string[];

      setUniqueDepts(depts.sort())
      setUniqueTypes(types.sort())

      setLoading(false)
    } catch (err) {
      console.error('Error fetching analytics:', err)
      setLoading(false)
    }
  }

  const calculateAnalytics = (allIncidents: any[]) => {
    // 1. Filter Data
    const filtered = allIncidents.filter(inc => {
      const matchDept = deptFilter === 'all' || (inc.department || 'Non spécifié') === deptFilter;
      const matchSev = severityFilter === 'all' || inc.severity === severityFilter;
      const matchType = typeFilter === 'all' || inc.incident_type === typeFilter;
      return matchDept && matchSev && matchType;
    });

    // --- Recurrence Analysis (Last 30 Days) ---
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    const recentIncidents = filtered.filter(i => {
      const d = new Date(i.created_at || i.date);
      return d >= thirtyDaysAgo;
    });

    const recurrenceMap = new Map<string, number>();
    recentIncidents.forEach(i => {
      const dept = i.department || 'Non spécifié';
      const type = i.incident_type || 'Type inconnu';
      const key = `${dept}|${type}`;
      recurrenceMap.set(key, (recurrenceMap.get(key) || 0) + 1);
    });

    const alerts: RecurrenceAlert[] = [];
    recurrenceMap.forEach((count, key) => {
      if (count > 3) {
        const [department, type] = key.split('|');
        alerts.push({ department, type, count });
      }
    });
    setRecurrenceAlerts(alerts);


    // --- KPI 1: Days Since Last Major Incident ---
    // For this specific KPI, we generally look at ALL major incidents to be safe,
    // but if the user filters, it answers "Days since last major incident matching criteria"
    const majorIncidents = filtered.filter(i => i.severity === 'Critique' || i.severity === 'Élevé');
    let days = 0;
    if (majorIncidents.length > 0) {
      const lastMajorDateStr = majorIncidents[0].date || majorIncidents[0].created_at;
      const lastMajorDate = new Date(lastMajorDateStr);
      const now = new Date();
      const diffTime = Math.abs(now.getTime() - lastMajorDate.getTime());
      days = Math.floor(diffTime / (1000 * 60 * 60 * 24));
    } else {
      days = 365; // Default safe value if none found in filter
    }

    // --- KPI 2: Safety Pyramid ---
    const severityCounts = filtered.reduce((acc: any, curr) => {
      const s = curr.severity || 'Faible';
      acc[s] = (acc[s] || 0) + 1;
      return acc;
    }, {});

    const nearMissCount = filtered.filter(i => i.incident_type === 'Quasi-accident').length;

    const criticalCount = (severityCounts['Critique'] || 0) + (severityCounts['Élevé'] || 0);
    const mediumCount = severityCounts['Moyen'] || 0;
    const lowCount = (severityCounts['Faible'] || 0);

    const pyramid = [
      { name: 'Majeur', value: criticalCount, color: '#ef4444' },
      { name: 'Moyen', value: mediumCount, color: '#eab308' },
      { name: 'Mineur/Quasi', value: lowCount + nearMissCount, color: '#22c55e' }
    ].filter(d => d.value > 0);

    // --- KPI 3: Trends (Last 6 Months) ---
    const months: any = {};
    const today = new Date();
    for (let i = 5; i >= 0; i--) {
      const d = new Date(today.getFullYear(), today.getMonth() - i, 1);
      const key = d.toLocaleString('fr-FR', { month: 'short' });
      months[key] = 0;
    }

    filtered.forEach(inc => {
      const d = new Date(inc.created_at || inc.date);
      const sixMonthsAgo = new Date();
      sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 6);

      if (d > sixMonthsAgo) {
        const key = d.toLocaleString('fr-FR', { month: 'short' });
        if (months[key] !== undefined) {
          months[key]++;
        }
      }
    });

    const trend = Object.keys(months).map(key => ({
      date: key,
      count: months[key]
    }));

    // --- KPI 4: Hotspots ---
    const locCounts = filtered.reduce((acc: any, curr) => {
      const loc = curr.department || curr.location || 'Non spécifié';
      acc[loc] = (acc[loc] || 0) + 1;
      return acc;
    }, {});

    const locChart = Object.entries(locCounts)
      .map(([name, value]: any) => ({ name, value }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 5);

    // --- KPI 5: Avg Resolution Time ---
    let totalResTime = 0;
    let resolvedCount = 0;

    filtered.forEach(i => {
      if (i.treatment_completed_at && i.created_at) {
        const start = new Date(i.created_at).getTime();
        const end = new Date(i.treatment_completed_at).getTime();
        const diff = end - start;
        if (diff > 0) {
          totalResTime += diff;
          resolvedCount++;
        }
      } else if (i.status === 'closed' && i.closure_date && i.created_at) {
        const start = new Date(i.created_at).getTime();
        const end = new Date(i.closure_date).getTime();
        const diff = end - start;
        if (diff > 0) {
          totalResTime += diff;
          resolvedCount++;
        }
      }
    });

    const avgTimeMs = resolvedCount > 0 ? totalResTime / resolvedCount : 0;
    const avgHrs = (avgTimeMs / (1000 * 60 * 60)).toFixed(2);

    // --- KPI 7: Time of Day ---
    const hoursBucket: any = {};
    for (let i = 0; i < 24; i++) hoursBucket[i] = 0;

    filtered.forEach(i => {
      let hour = -1;

      if (i.time) {
        const parts = i.time.split(':');
        if (parts.length > 0) {
          const h = parseInt(parts[0]);
          if (!isNaN(h)) hour = h;
        }
      }

      if (hour === -1 && i.created_at) {
        hour = new Date(i.created_at).getHours();
      }

      if (hour === -1 && i.date && i.date.includes('T')) {
        hour = new Date(i.date).getHours();
      }

      if (hour >= 0 && hour <= 23) {
        hoursBucket[hour]++;
      }
    });

    const todChart = Object.keys(hoursBucket).map(h => ({
      name: `${h}h`,
      value: hoursBucket[h]
    }));

    // --- KPI 8: Status Funnel ---
    const statusCounts = filtered.reduce((acc: any, curr) => {
      acc[curr.status || 'reported'] = (acc[curr.status || 'reported'] || 0) + 1;
      return acc;
    }, {});

    const funnel = [
      { name: 'Signalé', value: statusCounts['reported'] || 0, fill: '#94a3b8' },
      { name: 'Enquête', value: filtered.filter(i => ['investigating', 'pending_validation'].includes(i.status)).length, fill: '#3b82f6' },
      { name: 'Action', value: filtered.filter(i => ['action_required', 'val_tech_pending'].includes(i.status)).length, fill: '#f59e0b' },
      { name: 'Clôturé', value: statusCounts['closed'] || 0, fill: '#22c55e' }
    ].filter(d => d.value > 0);


    // --- Gamification: Safety Score ---
    // Base 100. Penalties for incidents in last 30 days.
    let score = 100;
    const penaltyMap: Record<string, number> = {
      'Critique': 15,
      'Élevé': 10,
      'Moyen': 5,
      'Faible': 2
    };

    recentIncidents.forEach(i => {
      const sev = i.severity || 'Faible';
      const penalty = penaltyMap[sev] || 2;
      score -= penalty;
    });

    if (score < 0) score = 0;

    // --- Summary Stats ---
    const total = filtered.length;
    const closed = filtered.filter(i => i.status === 'closed').length;

    setKpi({
      daysSinceLastMajor: days,
      totalIncidents: total,
      resolutionRate: total > 0 ? Math.round((closed / total) * 100) : 0,
      avgResolutionTime: `${avgHrs}h`,
      nearMissCount: nearMissCount,
      majorIncidentCount: criticalCount,
      safetyScore: score
    });

    setPyramidData(pyramid);
    setTrendData(trend);
    setLocationData(locChart);
    setTimeOfDayData(todChart);
    setStatusFunnelData(funnel);
  }

  const resetFilters = () => {
    setDeptFilter('all');
    setSeverityFilter('all');
    setTypeFilter('all');
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-96">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    )
  }

  const activeFiltersCount = [
    deptFilter !== 'all',
    severityFilter !== 'all',
    typeFilter !== 'all'
  ].filter(Boolean).length

  // --- Export Logic ---

  const getFilteredData = () => {
    return incidents.filter(inc => {
      const matchDept = deptFilter === 'all' || (inc.department || 'Non spécifié') === deptFilter;
      const matchSev = severityFilter === 'all' || inc.severity === severityFilter;
      const matchType = typeFilter === 'all' || inc.incident_type === typeFilter;
      return matchDept && matchSev && matchType;
    });
  };

  const handleExportExcel = () => {
    const data = getFilteredData();
    if (data.length === 0) {
      alert("Aucune donnée à exporter avec les filtres actuels.");
      return;
    }

    // Define CSV Headers
    const headers = ["Date", "Titre", "Type", "Gravité", "Département", "Statut", "Localisation"];
    const rows = data.map(i => [
      new Date(i.created_at).toLocaleDateString(),
      `"${i.title.replace(/"/g, '""')}"`, // Escape quotes
      i.incident_type,
      i.severity,
      i.department,
      i.status,
      `"${(i.location || '').replace(/"/g, '""')}"`
    ]);

    const csvContent = [
      headers.join(','),
      ...rows.map(r => r.join(','))
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", `hse_export_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleExportPDF = async () => {
    const data = getFilteredData();
    if (data.length === 0) {
      alert("Aucune donnée à exporter.");
      return;
    }

    const doc = new jsPDF();
    const logoUrl = '/logoOCP.jpeg';

    // OCP Colors
    // OCP Colors - Updated to Brand Green #00594C (RGB: 0, 89, 76)
    const OCP_GREEN = [0, 89, 76] as [number, number, number];
    const OCP_LIGHT_GREEN = [236, 253, 245] as [number, number, number]; // Light green for rows

    // Helper to load image
    const loadImage = (url: string): Promise<string> => {
      return new Promise((resolve, reject) => {
        const img = new Image();
        img.src = url;
        img.onload = () => {
          const canvas = document.createElement('canvas');
          canvas.width = img.width;
          canvas.height = img.height;
          const ctx = canvas.getContext('2d');
          if (ctx) {
            ctx.drawImage(img, 0, 0);
            resolve(canvas.toDataURL('image/jpeg'));
          } else reject('Canvas error');
        };
        img.onerror = reject;
      });
    };

    // --- Header Decoration ---
    doc.setFillColor(...OCP_GREEN);
    doc.rect(0, 0, 210, 5, 'F'); // Top bar

    // Logo & Title
    try {
      const logoData = await loadImage(logoUrl);
      doc.addImage(logoData, 'JPEG', 15, 12, 25, 25);
    } catch (e) {
      console.warn("Logo OCP not found");
    }

    doc.setFont("helvetica", "bold");
    doc.setFontSize(22);
    doc.setTextColor(...OCP_GREEN);
    doc.text("RAPPORT MENSUEL HSE", 200, 25, { align: 'right' });

    doc.setFont("helvetica", "normal");
    doc.setFontSize(10);
    doc.setTextColor(100);
    doc.text(`Export du : ${new Date().toLocaleDateString('fr-FR')}`, 200, 32, { align: 'right' });
    doc.text(`Filtres : ${deptFilter === 'all' ? 'Tous Départements' : deptFilter}`, 200, 37, { align: 'right' });

    // Summary Box
    doc.setDrawColor(200);
    doc.setFillColor(245, 247, 250);
    doc.roundedRect(15, 45, 180, 20, 2, 2, 'FD');

    doc.setFontSize(10);
    doc.setTextColor(50);
    doc.text(`Total Incidents: ${data.length}`, 25, 58);
    doc.text(`Critiques: ${data.filter(i => i.severity === 'Critique').length}`, 80, 58);
    doc.text(`Taux Résolution: ${kpi.resolutionRate}%`, 130, 58);

    // Table
    autoTable(doc, {
      startY: 75,
      head: [['Date', 'Titre', 'Type', 'Gravité', 'Dpt', 'Statut']],
      body: data.map(i => [
        new Date(i.created_at).toLocaleDateString(),
        i.title,
        i.incident_type,
        i.severity,
        i.department,
        i.status
      ]),
      theme: 'grid',
      headStyles: {
        fillColor: OCP_GREEN, // Green header
        fontSize: 10,
        fontStyle: 'bold'
      },
      styles: {
        fontSize: 9,
        cellPadding: 3
      },
      alternateRowStyles: {
        fillColor: OCP_LIGHT_GREEN
      },
      didDrawPage: (data) => {
        // Footer
        const pageCount = (doc.internal as any).getNumberOfPages();
        doc.setFontSize(8);
        doc.setTextColor(150);
        doc.text(`Page ${pageCount}`, 195, 290, { align: 'right' });
        doc.text(`HSE Incidents App - OCP Group`, 15, 290);
      }
    });

    const fileName = `HSE_Rapport_${new Date().toISOString().slice(0, 10)}.pdf`;
    doc.save(fileName);
  };

  return (
    <div className="space-y-6">
      {/* Filters & Export Bar */}
      <Card className={`bg-slate-50 border-slate-200 shadow-sm transition-all duration-200 ${showFilters ? 'ring-2 ring-primary/5 ring-offset-2' : ''}`}>
        <CardHeader className="pb-2 cursor-pointer" onClick={() => setShowFilters(!showFilters)}>
          <div className="flex items-center justify-between">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <Filter className={`h-4 w-4 ${activeFiltersCount > 0 ? 'text-blue-600' : 'text-slate-500'}`} />
              Filtres & Exports
              {activeFiltersCount > 0 && (
                <Badge variant="secondary" className="ml-2 bg-blue-100 text-blue-700 hover:bg-blue-200 text-xs px-2 py-0.5 h-5">
                  {activeFiltersCount} actif{activeFiltersCount > 1 ? 's' : ''}
                </Badge>
              )}
            </CardTitle>
            <div className="flex gap-2">
              {/* Export Buttons (Visible even if filters collapsed, optional? No, let's put them in content or header? Header is cleaner for quick access) */}
              {/* Actually user might want to export without opening filters. Let's put them in the header row but stopPropagation */}
              <Button variant="outline" size="sm" className="h-8 gap-2 flex" onClick={(e: React.MouseEvent) => { e.stopPropagation(); handleExportExcel(); }}>
                <FileSpreadsheet className="h-3.5 w-3.5 text-green-600" />
                Excel
              </Button>
              <Button variant="outline" size="sm" className="h-8 gap-2 flex" onClick={(e: React.MouseEvent) => { e.stopPropagation(); handleExportPDF(); }}>
                <FileText className="h-3.5 w-3.5 text-red-600" />
                PDF
              </Button>
              <Button variant="ghost" size="sm" className="h-8 w-8 p-0">
                {showFilters ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
              </Button>
            </div>
          </div>
        </CardHeader>
        {showFilters && (
          <CardContent>
            <div className="flex flex-col md:flex-row gap-4 items-end md:items-center animate-in slide-in-from-top-2 duration-200">

              {/* Dept Filter - Only for Chief Mod */}
              {['chief_moderator', 'admin'].includes(userRole) && (
                <div className="w-full md:w-48 space-y-1">
                  <label className="text-xs text-muted-foreground ml-1">Département</label>
                  <Select value={deptFilter} onValueChange={setDeptFilter}>
                    <SelectTrigger className="h-8 bg-white" style={{ zIndex: 100060 }}>
                      <SelectValue placeholder="Tous" />
                    </SelectTrigger>
                    <SelectContent style={{ zIndex: 100060 }}>
                      <SelectItem value="all">Tous les départements</SelectItem>
                      {uniqueDepts.map(d => (
                        <SelectItem key={d} value={d}>{d}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}

              {/* Severity Filter */}
              <div className="w-full md:w-48 space-y-1">
                <label className="text-xs text-muted-foreground ml-1">Gravité</label>
                <Select value={severityFilter} onValueChange={setSeverityFilter}>
                  <SelectTrigger className="h-8 bg-white" style={{ zIndex: 100060 }}>
                    <SelectValue placeholder="Toutes" />
                  </SelectTrigger>
                  <SelectContent style={{ zIndex: 100060 }}>
                    <SelectItem value="all">Toutes les gravités</SelectItem>
                    <SelectItem value="Faible">Faible</SelectItem>
                    <SelectItem value="Moyen">Moyen</SelectItem>
                    <SelectItem value="Élevé">Élevé</SelectItem>
                    <SelectItem value="Critique">Critique</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {/* Type Filter */}
              <div className="w-full md:w-48 space-y-1">
                <label className="text-xs text-muted-foreground ml-1">Type d'incident</label>
                <Select value={typeFilter} onValueChange={setTypeFilter}>
                  <SelectTrigger className="h-8 bg-white" style={{ zIndex: 100060 }}>
                    <SelectValue placeholder="Tous" />
                  </SelectTrigger>
                  <SelectContent style={{ zIndex: 100060 }}>
                    <SelectItem value="all">Tous les types</SelectItem>
                    {uniqueTypes.map(t => (
                      <SelectItem key={t} value={t}>{t}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* Reset Button */}
              {(deptFilter !== 'all' || severityFilter !== 'all' || typeFilter !== 'all') && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={resetFilters}
                  className="text-red-500 hover:text-red-700 hover:bg-red-50 h-8 px-2"
                >
                  <XCircle className="h-4 w-4 mr-1" />
                  Effacer les filtres
                </Button>
              )}
            </div>
          </CardContent>
        )}
      </Card>

      {/* Hero Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">

        <Card className="border-l-4 border-l-green-500 shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-gray-600">Jours sans accident</CardTitle>
            <Shield className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{kpi.daysSinceLastMajor}</div>
            <p className="text-xs text-muted-foreground">Depuis dernier majeur</p>
          </CardContent>
        </Card>

        <Card className="shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-gray-600">Total Incidents</CardTitle>
            <Activity className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{kpi.totalIncidents}</div>
            <p className="text-xs text-muted-foreground">{kpi.nearMissCount} quasi-accidents</p>
          </CardContent>
        </Card>

        <Card className="shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-gray-600">Taux de Résolution</CardTitle>
            <CheckCircle className="h-4 w-4 text-purple-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{kpi.resolutionRate}%</div>
            <Progress value={kpi.resolutionRate} className="h-2 mt-2" />
          </CardContent>
        </Card>

        {/* Enhanced KPI: Time to Resolution */}
        <Card className="shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-gray-600">Temps Moyen Résol.</CardTitle>
            <Clock className="h-4 w-4 text-orange-500" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{kpi.avgResolutionTime}</div>
            <p className="text-xs text-muted-foreground">Cycle de traitement</p>
          </CardContent>
        </Card>

        {/* Gamification: Safety Score */}
        <Card className={`shadow-sm border-l-4 ${kpi.safetyScore >= 80 ? 'border-l-green-500' : kpi.safetyScore >= 50 ? 'border-l-yellow-500' : 'border-l-red-500'}`}>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-gray-600">Score de Sécurité</CardTitle>
            <Award className={`h-4 w-4 ${kpi.safetyScore >= 80 ? 'text-green-500' : kpi.safetyScore >= 50 ? 'text-yellow-500' : 'text-red-500'}`} />
          </CardHeader>
          <CardContent>
            <div className="flex items-baseline gap-1">
              <div className="text-2xl font-bold">{kpi.safetyScore}</div>
              <span className="text-xs text-muted-foreground">/ 100</span>
            </div>
            <p className="text-xs text-muted-foreground">
              {kpi.safetyScore >= 90 ? 'Excellent ! 🏆' : kpi.safetyScore >= 70 ? 'Bon niveau' : 'Attention requise'}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Recurrence Alerts - Conditional Display */}
      {recurrenceAlerts.length > 0 && (
        <Card className="border-l-4 border-l-red-500 bg-red-50/50 shadow-sm animate-in slide-in-from-top-2">
          <CardHeader className="pb-2">
            <CardTitle className="text-base font-bold text-red-700 flex items-center gap-2">
              <Megaphone className="h-5 w-5" />
              Alertes de Récurrence (Derniers 30 jours)
            </CardTitle>
            <CardDescription className="text-red-600/80">
              Zones avec plus de 3 incidents du même type identifiées.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {recurrenceAlerts.map((alert, idx) => (
                <div key={idx} className="bg-white p-3 rounded-md border border-red-100 shadow-sm flex items-start gap-3">
                  <div className="bg-red-100 p-2 rounded-full">
                    <AlertTriangle className="h-4 w-4 text-red-600" />
                  </div>
                  <div>
                    <h4 className="font-semibold text-sm text-gray-900">{alert.department}</h4>
                    <p className="text-xs text-red-600 font-medium">{alert.type}</p>
                    <p className="text-xs text-gray-500 mt-1">
                      <span className="font-bold text-red-600 text-lg">{alert.count}</span> incidents
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Row 1: Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">

        {/* Trend Chart */}
        <Card className="col-span-1 lg:col-span-2 shadow-sm">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <TrendingUp className="h-5 w-5 text-blue-600" />
              Tendance des Incidents
            </CardTitle>
            <CardDescription>Évolution des signalements sur 6 mois</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-[300px] w-full" style={{ height: '300px' }}>
              {trendData.every(d => d.count === 0) ? (
                <div className="flex h-full w-full items-center justify-center text-muted-foreground border-2 border-dashed rounded-lg">
                  Aucune donnée
                </div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={trendData}>
                    <defs>
                      <linearGradient id="colorCount" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.8} />
                        <stop offset="95%" stopColor="#3b82f6" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} />
                    <XAxis dataKey="date" />
                    <YAxis allowDecimals={false} />
                    <Tooltip contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }} />
                    <Area type="monotone" dataKey="count" stroke="#3b82f6" fillOpacity={1} fill="url(#colorCount)" />
                  </AreaChart>
                </ResponsiveContainer>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Time of Day */}
        <Card className="shadow-sm">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Clock className="h-5 w-5 text-indigo-600" />
              Heure de Survenue
            </CardTitle>
            <CardDescription>Distribution horaire des incidents</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-[300px] w-full" style={{ height: '300px' }}>
              {timeOfDayData.every(d => d.value === 0) ? (
                <div className="flex h-full w-full items-center justify-center text-muted-foreground border-2 border-dashed rounded-lg">
                  <span>Aucune donnée horaire</span>
                </div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={timeOfDayData}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} />
                    <XAxis dataKey="name" interval={3} fontSize={12} />
                    <YAxis allowDecimals={false} />
                    <Tooltip />
                    <Bar dataKey="value" fill="#6366f1" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Entonnoir de Statut */}
        <Card className="shadow-sm">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Filter className="h-5 w-5 text-teal-600" />
              Entonnoir de Traitement
            </CardTitle>
            <CardDescription>État d'avancement du pipeline</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-[300px] w-full flex items-center justify-center" style={{ height: '300px' }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={statusFunnelData} layout="vertical" margin={{ left: 20 }}>
                  <XAxis type="number" hide />
                  <YAxis dataKey="name" type="category" width={80} style={{ fontSize: '12px', fontWeight: 'bold' }} />
                  <Tooltip cursor={{ fill: 'transparent' }} />
                  <Bar dataKey="value" radius={[0, 4, 4, 0]} barSize={40}>
                    {statusFunnelData.map((entry, index) => (
                      <Cell key={`cell - ${index} `} fill={entry.fill} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        {/* Safety Pyramid */}
        <Card className="shadow-sm">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <BarChart3 className="h-5 w-5 text-orange-600" />
              Pyramide de Sécurité
            </CardTitle>
            <CardDescription>Répartition par gravité</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-[300px] w-full flex items-center justify-center" style={{ height: '300px' }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={pyramidData} layout="vertical" margin={{ left: 10, right: 10 }}>
                  <CartesianGrid strokeDasharray="3 3" horizontal={false} />
                  <XAxis type="number" allowDecimals={false} />
                  <YAxis dataKey="name" type="category" width={100} style={{ fontSize: '11px' }} />
                  <Tooltip cursor={{ fill: 'transparent' }} />
                  <Bar dataKey="value" radius={[0, 4, 4, 0]}>
                    {pyramidData.map((entry, index) => (
                      <Cell key={`cell - ${index} `} fill={entry.color} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

      </div>

      {/* Smart Synthesis (AI-Like Summary) */}
      <Card className="border-none shadow-lg bg-gradient-to-br from-slate-50 to-white overflow-hidden">
        <CardHeader className="border-b border-slate-100 bg-white/50 backdrop-blur-sm">
          <CardTitle className="flex items-center gap-2 text-purple-700">
            <Brain className="h-5 w-5" />
            Synthèse Intelligente
          </CardTitle>
          <CardDescription>Analyse automatique des points clés du mois</CardDescription>
        </CardHeader>
        <CardContent className="p-6">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {(() => {
              const insights = [];
              const viewData = getFilteredData();

              if (viewData.length === 0) return <div className="col-span-full text-center py-8 text-muted-foreground italic">Pas assez de données pour générer une synthèse.</div>;

              // 1. Dominant Type
              const typeCounts: Record<string, number> = {};
              viewData.forEach(i => { typeCounts[i.incident_type] = (typeCounts[i.incident_type] || 0) + 1; });
              const domType = Object.entries(typeCounts).sort((a, b) => b[1] - a[1])[0];
              if (domType) {
                insights.push(
                  <div key="dom" className="flex flex-col gap-3 p-4 rounded-xl bg-purple-50/50 border border-purple-100 hover:shadow-md transition-all">
                    <div className="flex items-center gap-3">
                      <div className="p-2 bg-purple-100 rounded-lg text-purple-600">
                        <Layers className="h-5 w-5" />
                      </div>
                      <h4 className="font-semibold text-purple-900">Type Dominant</h4>
                    </div>
                    <p className="text-sm text-slate-600 leading-relaxed">
                      La majorité des incidents (<span className="font-bold text-purple-700">{Math.round(domType[1] / viewData.length * 100)}%</span>) sont des <strong>"{domType[0]}"</strong>.
                    </p>
                  </div>
                );
              }

              // 2. Severity Alert
              const critCount = viewData.filter(i => ['Critique', 'Élevé'].includes(i.severity)).length;
              if (critCount > 0) {
                insights.push(
                  <div key="sev" className="flex flex-col gap-3 p-4 rounded-xl bg-red-50/50 border border-red-100 hover:shadow-md transition-all">
                    <div className="flex items-center gap-3">
                      <div className="p-2 bg-red-100 rounded-lg text-red-600">
                        <AlertTriangle className="h-5 w-5" />
                      </div>
                      <h4 className="font-semibold text-red-900">Vigilance Requise</h4>
                    </div>
                    <p className="text-sm text-slate-600 leading-relaxed">
                      <strong className="text-red-700">{critCount} incidents</strong> nécessitent une attention immédiate (Critique/Élevé).
                    </p>
                  </div>
                );
              } else {
                insights.push(
                  <div key="sev" className="flex flex-col gap-3 p-4 rounded-xl bg-green-50/50 border border-green-100 hover:shadow-md transition-all">
                    <div className="flex items-center gap-3">
                      <div className="p-2 bg-green-100 rounded-lg text-green-600">
                        <CheckCircle2 className="h-5 w-5" />
                      </div>
                      <h4 className="font-semibold text-green-900">Sécurité Maîtrisée</h4>
                    </div>
                    <p className="text-sm text-slate-600 leading-relaxed">
                      Aucun incident majeur détecté dans cette vue. Continuez ainsi !
                    </p>
                  </div>
                );
              }

              // 3. Performance
              insights.push(
                <div key="perf" className="flex flex-col gap-3 p-4 rounded-xl bg-blue-50/50 border border-blue-100 hover:shadow-md transition-all">
                  <div className="flex items-center gap-3">
                    <div className="p-2 bg-blue-100 rounded-lg text-blue-600">
                      <CheckCircle2 className="h-5 w-5" />
                    </div>
                    <h4 className="font-semibold text-blue-900">Performance</h4>
                  </div>
                  <p className="text-sm text-slate-600 leading-relaxed">
                    Taux de résolution : <strong className="text-blue-700">{kpi.resolutionRate}%</strong>.
                    {kpi.resolutionRate < 50 ? " Des actions de clôture sont recommandées." : " Bonne dynamique de traitement."}
                  </p>
                </div>
              );

              // 4. Hotspot (Zone)
              const deptCounts: Record<string, number> = {};
              viewData.forEach(i => { deptCounts[i.department || 'Inconnu'] = (deptCounts[i.department || 'Inconnu'] || 0) + 1; });
              const hotspot = Object.entries(deptCounts).sort((a, b) => b[1] - a[1])[0];
              if (hotspot) {
                insights.push(
                  <div key="zone" className="flex flex-col gap-3 p-4 rounded-xl bg-orange-50/50 border border-orange-100 hover:shadow-md transition-all">
                    <div className="flex items-center gap-3">
                      <div className="p-2 bg-orange-100 rounded-lg text-orange-600">
                        <MapPin className="h-5 w-5" />
                      </div>
                      <h4 className="font-semibold text-orange-900">Zone à Risque via Hotspot</h4>
                    </div>
                    <p className="text-sm text-slate-600 leading-relaxed">
                      Le département <strong>"{hotspot[0]}"</strong> concentre le plus de signalements ({hotspot[1]}).
                    </p>
                  </div>
                );
              }

              // 5. Trend
              const recent = viewData.filter(i => {
                const d = new Date(i.created_at);
                const now = new Date();
                return d.getTime() > now.getTime() - (7 * 24 * 60 * 60 * 1000);
              }).length;

              insights.push(
                <div key="trend" className="flex flex-col gap-3 p-4 rounded-xl bg-indigo-50/50 border border-indigo-100 hover:shadow-md transition-all">
                  <div className="flex items-center gap-3">
                    <div className="p-2 bg-indigo-100 rounded-lg text-indigo-600">
                      <TrendingUp className="h-5 w-5" />
                    </div>
                    <h4 className="font-semibold text-indigo-900">Tendance (7j)</h4>
                  </div>
                  <p className="text-sm text-slate-600 leading-relaxed">
                    {recent} nouveaux incidents signalés.
                    {recent === 0 ? " Semaine calme." : " Activité récente détectée."}
                  </p>
                </div>
              );

              return insights;
            })()}
          </div>
        </CardContent>
      </Card>

    </div>
  )
}