import React, { useEffect, useState, useMemo } from 'react';
import { MapContainer, TileLayer, Marker, Popup, useMap } from 'react-leaflet';
import { renderToString } from 'react-dom/server';
import { supabase } from '../lib/supabaseClient';
import {
    Loader2, AlertTriangle, Eye, Info, Calendar,
    Flame, Stethoscope, Shield, Wrench, Leaf, HardHat, MoreHorizontal, Filter, X,
    CarFront, Beaker, Activity, AlertOctagon, CornerRightUp, Truck
} from 'lucide-react';
import { Button } from './ui/button';
import { Badge } from './ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './ui/select';
import { format } from 'date-fns';
import { fr } from 'date-fns/locale';
import { Calendar as CalendarComponent } from './ui/calendar';
import 'leaflet/dist/leaflet.css';
import L from 'leaflet';
import { canViewRole } from '../utils/roles-permissions';

// Fix Leaflet's default icon path issues in React
import icon from 'leaflet/dist/images/marker-icon.png';
import iconShadow from 'leaflet/dist/images/marker-shadow.png';

let DefaultIcon = L.icon({
    iconUrl: icon,
    shadowUrl: iconShadow,
    iconSize: [25, 41],
    iconAnchor: [12, 41]
});

L.Marker.prototype.options.icon = DefaultIcon;

interface IncidentMapProps {
    userId: string;
    userRole: string;
    onNavigateToIncident?: (incidentId: string) => void;
}

interface MapIncident {
    id: string;
    title: string;
    location: string;
    status: string;
    severity: string;
    lat?: number;
    lng?: number;
    description?: string;
    created_at?: string;
    incident_type?: string;
    photos?: string[];
    user_role?: string;
}

// ---------------------------------------------------------------------------
// Helpers for Custom Markers
// ---------------------------------------------------------------------------

const getIncidentIcon = (type: string | undefined) => {
    const t = type?.toLowerCase() || '';

    // Fire / Explosion
    if (t.includes('incendie') || t.includes('explosion') || t.includes('fire')) return <Flame size={16} />;

    // Medical / Injury / Health
    if (t.includes('blessure') || t.includes('médical') || t.includes('injury') || t.includes('maladie') || t.includes('santé')) return <Stethoscope size={16} />;

    // Environmental / Chemical
    if (t.includes('chimique') || t.includes('chemical') || t.includes('déversement') || t.includes('spill') || t.includes('toxique')) return <Beaker size={16} />;
    if (t.includes('environnement') || t.includes('nature') || t.includes('fuite')) return <Leaf size={16} />;

    // Vehicle
    if (t.includes('véhicule') || t.includes('vehicle') || t.includes('accident de la route') || t.includes('collision')) return <Truck size={16} />;

    // Security
    if (t.includes('sécurité') || t.includes('security') || t.includes('vol') || t.includes('intrusion')) return <Shield size={16} />;

    // Equipment / Material
    if (t.includes('équipement') || t.includes('matériel') || t.includes('panne') || t.includes('maintenance') || t.includes('défaillance')) return <Wrench size={16} />;

    // Near miss / Quasi-accident
    if (t.includes('quasi') || t.includes('near') || t.includes('miss')) return <AlertOctagon size={16} />;

    // Work / Construction
    if (t.includes('travaux') || t.includes('chute') || t.includes('construction')) return <HardHat size={16} />;

    // Default
    return <AlertTriangle size={16} />;
};

const getSeverityColorHex = (severity: string) => {
    switch (severity?.toLowerCase()) {
        case 'critical':
        case 'critique': return '#ef4444'; // red-500
        case 'high':
        case 'élevé': return '#f97316'; // orange-500
        case 'medium':
        case 'moyen':
        case 'moyenne': return '#eab308'; // yellow-500
        case 'low':
        case 'faible': return '#22c55e'; // green-500
        default: return '#6b7280'; // gray-500
    }
};

const createCustomIcon = (incident: MapIncident) => {
    const color = getSeverityColorHex(incident.severity);
    const iconComponent = getIncidentIcon(incident.incident_type);
    const iconHtml = renderToString(iconComponent);

    return L.divIcon({
        className: 'custom-div-icon',
        html: `
            <div style="
                background-color: ${color};
                width: 30px;
                height: 30px;
                border-radius: 50% 50% 50% 0;
                transform: rotate(-45deg);
                display: flex;
                align-items: center;
                justify-content: center;
                border: 2px solid white;
                box-shadow: 0 2px 5px rgba(0,0,0,0.3);
            ">
                <div style="transform: rotate(45deg); color: white; display: flex;">
                    ${iconHtml}
                </div>
            </div>
        `,
        iconSize: [30, 42],
        iconAnchor: [15, 42],
        popupAnchor: [0, -40]
    });
};

// Map Updater Component
function MapUpdater({ incidents }: { incidents: MapIncident[] }) {
    const map = useMap();
    useEffect(() => {
        if (incidents.length > 0) {
            const valid = incidents.filter(i => i.lat && i.lng);
            if (valid.length > 0) {
                const bounds = L.latLngBounds(valid.map(i => [i.lat!, i.lng!]));
                map.fitBounds(bounds, { padding: [50, 50], maxZoom: 15 });
            }
        }
    }, [incidents, map]);
    return null;
}

// Auto Zoom Button
function AutoZoomButton({ incidents }: { incidents: MapIncident[] }) {
    const map = useMap();
    const handleZoom = (e: React.MouseEvent) => {
        e.stopPropagation();
        if (incidents.length > 0) {
            const valid = incidents.filter(i => i.lat && i.lng);
            if (valid.length > 0) {
                const bounds = L.latLngBounds(valid.map(i => [i.lat!, i.lng!]));
                map.fitBounds(bounds, { padding: [50, 50], maxZoom: 15 });
            }
        }
    };
    return (
        <div className="leaflet-bottom leaflet-left" style={{ pointerEvents: 'auto', zIndex: 1000 }}>
            <div className="leaflet-control leaflet-bar">
                <a role="button" title="Recentrer" href="#" onClick={handleZoom} className="flex items-center justify-center bg-white text-gray-700 hover:bg-gray-50 font-bold w-8 h-8">
                    ⛶
                </a>
            </div>
        </div>
    );
}

export function IncidentMapLocal({ userId, userRole, onNavigateToIncident }: IncidentMapProps) {
    const [incidents, setIncidents] = useState<MapIncident[]>([]);
    const [loading, setLoading] = useState(true);
    const [showFilters, setShowFilters] = useState(false); // Collapsible state


    // Filters State
    const [filterStatus, setFilterStatus] = useState<string>('all');
    const [filterSeverity, setFilterSeverity] = useState<string>('all');
    const [filterType, setFilterType] = useState<string>('all');
    const [dateRange, setDateRange] = useState<{ from?: Date; to?: Date }>({});

    useEffect(() => {
        const fetchIncidents = async () => {
            try {
                setLoading(true);
                // Need to fetch user_role to filter visibility
                // Using nested select to get role from users table
                const { data, error } = await supabase
                    .from('incidents')
                    .select('id, title, location, status, severity, description, created_at, incident_type, files, users(role)');

                if (error) throw error;

                if (data) {
                    const validIncidents = data
                        .map((inc: any) => {
                            if (!inc.location) return null;
                            const parts = inc.location.split(',').map((s: string) => parseFloat(s.trim()));
                            if (parts.length === 2 && !isNaN(parts[0]) && !isNaN(parts[1])) {
                                return {
                                    ...inc,
                                    lat: parts[0],
                                    lng: parts[1],
                                    incident_type: inc.incident_type,
                                    photos: inc.files || [],
                                    user_role: inc.users?.role || 'unknown'
                                };
                            }
                            return null;
                        })
                        .filter((item): item is MapIncident => item !== null)
                        // Filter by hierarchy visibility
                        .filter(item => canViewRole(userRole, item.user_role || 'unknown'));

                    setIncidents(validIncidents);
                }
            } catch (err) {
                console.error('Error fetching map incidents:', err);
            } finally {
                setLoading(false);
            }
        };

        fetchIncidents();
    }, [userRole]); // Depend on userRole to refetch if it changes

    // Filter Logic
    const filteredIncidents = useMemo(() => {
        return incidents.filter(incident => {
            // Exclude closed incidents
            if (incident.status === 'closed' || incident.status === 'fermé') return false;

            const matchesStatus = filterStatus === 'all' || incident.status === filterStatus;
            const matchesSeverity = filterSeverity === 'all' || incident.severity === filterSeverity;
            const matchesType = filterType === 'all' || incident.incident_type === filterType;

            // Restrict to Benguerir Bounds
            // Bounds: [[32.170, -8.000], [32.300, -7.900]]
            const isInsideBenguerir =
                incident.lat! >= 32.170 && incident.lat! <= 32.300 &&
                incident.lng! >= -8.000 && incident.lng! <= -7.900;

            let matchesDate = true;
            if (dateRange.from && incident.created_at) {
                const date = new Date(incident.created_at);
                matchesDate = matchesDate && date >= dateRange.from;
            }
            if (dateRange.to && incident.created_at) {
                const date = new Date(incident.created_at);
                // Set to end of day
                const toDate = new Date(dateRange.to);
                toDate.setHours(23, 59, 59, 999);
                matchesDate = matchesDate && date <= toDate;
            }

            return matchesStatus && matchesSeverity && matchesType && matchesDate && isInsideBenguerir;
        });
    }, [incidents, filterStatus, filterSeverity, filterType, dateRange]);

    // Unique types for filter
    const uniqueTypes = useMemo(() => Array.from(new Set(incidents.map(i => i.incident_type).filter(Boolean))), [incidents]);

    const getSeverityColor = (severity: string) => {
        switch (severity?.toLowerCase()) {
            case 'critical':
            case 'critique': return 'bg-red-100 text-red-800 border-red-200 border';
            case 'high':
            case 'élevé': return 'bg-orange-100 text-orange-800 border-orange-200 border';
            case 'medium':
            case 'moyen':
            case 'moyenne': return 'bg-yellow-100 text-yellow-800 border-yellow-200 border';
            case 'low':
            case 'faible': return 'bg-green-100 text-green-800 border-green-200 border';
            default: return 'bg-gray-100 text-gray-800 border-gray-200 border';
        }
    };

    const getStatusDictionary = (status: string) => {
        const map: Record<string, string> = {
            'reported': 'Signalé',
            'in_progress': 'En cours',
            'resolved': 'Résolu',
            'validated': 'Validé',
            'rejected': 'Rejeté',
            'pending_review': 'En attente',
            'escalated': 'Escaladé'
        };
        return map[status] || status;
    };

    if (loading) {
        return (
            <div className="flex justify-center items-center h-96 bg-gray-50 border rounded-lg">
                <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
            </div>
        );
    }

    // Default center
    const centerLat = incidents.length > 0 ? incidents.reduce((sum, inc) => sum + (inc.lat || 0), 0) / incidents.length : 31.7917;
    const centerLng = incidents.length > 0 ? incidents.reduce((sum, inc) => sum + (inc.lng || 0), 0) / incidents.length : -7.0926;

    return (
        <div className="flex flex-col gap-4">
            {/* ----------------- FILTER BAR ----------------- */}
            {/* ----------------- FILTER BAR (Popover Style) ----------------- */}
            {/* ----------------- FILTER BAR (Collapsible Style) ----------------- */}
            <div className="bg-white p-3 rounded-lg border shadow-sm flex flex-col gap-3 relative" style={{ zIndex: 50 }}>
                <div className="flex justify-between items-center">
                    <Button
                        variant="outline"
                        size="sm"
                        className="gap-2"
                        onClick={() => setShowFilters(!showFilters)}
                    >
                        <Filter className="w-4 h-4" />
                        {showFilters ? 'Masquer les filtres' : 'Afficher les filtres'}
                        {(filterStatus !== 'all' || filterSeverity !== 'all' || filterType !== 'all') && (
                            <Badge variant="secondary" className="ml-1 h-5 px-1.5 text-[10px]">Active</Badge>
                        )}
                    </Button>

                    <div className="text-xs text-gray-500 font-medium">
                        {filteredIncidents.length} résultat(s) trouvé(s)
                    </div>
                </div>

                {showFilters && (
                    <div className="pt-2 border-t mt-1 grid grid-cols-1 md:grid-cols-4 gap-4">
                        <div className="space-y-1">
                            <label className="text-xs font-medium text-gray-700">Statut</label>
                            <Select value={filterStatus} onValueChange={setFilterStatus}>
                                <SelectTrigger className="w-full text-xs h-9">
                                    <SelectValue placeholder="Statut" />
                                </SelectTrigger>
                                <SelectContent className="z-[9999]" style={{ zIndex: 100005 }}>
                                    <SelectItem value="all">Tous les statuts</SelectItem>
                                    <SelectItem value="reported">Signalé</SelectItem>
                                    <SelectItem value="in_progress">En cours</SelectItem>
                                    <SelectItem value="resolved">Résolu</SelectItem>
                                    <SelectItem value="validated">Validé</SelectItem>
                                </SelectContent>
                            </Select>
                        </div>

                        <div className="space-y-1">
                            <label className="text-xs font-medium text-gray-700">Gravité</label>
                            <Select value={filterSeverity} onValueChange={setFilterSeverity}>
                                <SelectTrigger className="w-full text-xs h-9">
                                    <SelectValue placeholder="Gravité" />
                                </SelectTrigger>
                                <SelectContent className="z-[9999]" style={{ zIndex: 100005 }}>
                                    <SelectItem value="all">Toute gravité</SelectItem>
                                    <SelectItem value="Critique">Critique</SelectItem>
                                    <SelectItem value="Élevé">Élevé</SelectItem>
                                    <SelectItem value="Moyen">Moyen</SelectItem>
                                    <SelectItem value="Faible">Faible</SelectItem>
                                </SelectContent>
                            </Select>
                        </div>

                        <div className="space-y-1">
                            <label className="text-xs font-medium text-gray-700">Type d'incident</label>
                            <Select value={filterType} onValueChange={setFilterType}>
                                <SelectTrigger className="w-full text-xs h-9">
                                    <SelectValue placeholder="Type d'incident" />
                                </SelectTrigger>
                                <SelectContent className="z-[9999]" style={{ zIndex: 100005 }}>
                                    <SelectItem value="all">Tous les types</SelectItem>
                                    {uniqueTypes.map(type => (
                                        <SelectItem key={type} value={type || 'unknown'}>{type}</SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>

                        <div className="flex items-end">
                            <Button
                                variant="ghost"
                                size="sm"
                                className="h-9 w-full text-xs text-red-500 hover:text-red-700 hover:bg-red-50 border border-transparent hover:border-red-100"
                                onClick={() => {
                                    setFilterStatus('all');
                                    setFilterSeverity('all');
                                    setFilterType('all');
                                }}
                            >
                                <X className="w-3 h-3 mr-1" />
                                Réinitialiser les filtres
                            </Button>
                        </div>
                    </div>
                )}
            </div>

            {/* ----------------- MAP CONTAINER ----------------- */}
            <div style={{ height: '600px', width: '100%' }} className="w-full border rounded-lg overflow-hidden shadow-sm relative z-0">
                <MapContainer
                    center={[32.235, -7.953]} // Fixed Center (Benguerir)
                    zoom={13}
                    minZoom={12}
                    maxBounds={[[32.170, -8.000], [32.300, -7.900]]} // Limit navigation
                    maxBoundsViscosity={1.0} // Hard stop
                    style={{ height: '100%', width: '100%' }}
                >
                    <TileLayer
                        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                    />
                    <MapUpdater incidents={filteredIncidents} />
                    <AutoZoomButton incidents={filteredIncidents} />

                    {filteredIncidents.map((incident) => (
                        <Marker
                            key={incident.id}
                            position={[incident.lat!, incident.lng!]}
                            icon={createCustomIcon(incident)}
                        >
                            <Popup className="custom-popup">
                                <div className="p-1 min-w-[200px]">
                                    <div className="flex flex-col gap-1 mb-2">
                                        <div className="flex justify-between items-start gap-2">
                                            <h3 className="font-bold text-sm leading-snug">{incident.title}</h3>
                                            <Badge className={`${getSeverityColor(incident.severity)} px-1.5 py-0.5 text-[10px] whitespace-nowrap`}>
                                                {incident.severity}
                                            </Badge>
                                        </div>
                                    </div>

                                    <div className="space-y-1.5 mb-3 text-sm text-gray-600 bg-gray-50 p-2 rounded-md">
                                        <div className="flex items-center text-xs">
                                            <Info className="w-3 h-3 mr-2 text-blue-500" />
                                            <span className="font-medium">{getStatusDictionary(incident.status)}</span>
                                        </div>
                                        <div className="flex items-center text-xs">
                                            <Calendar className="w-3 h-3 mr-2 text-gray-500" />
                                            <span>{incident.created_at ? new Date(incident.created_at).toLocaleDateString() : '-'}</span>
                                        </div>
                                    </div>

                                    <Button
                                        size="sm"
                                        className="w-full text-xs h-8 bg-blue-600 hover:bg-blue-700 text-white shadow-sm"
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            if (onNavigateToIncident) {
                                                onNavigateToIncident(incident.id);
                                            }
                                        }}
                                    >
                                        <Eye className="w-3 h-3 mr-1.5" />
                                        Voir plus
                                    </Button>
                                </div>
                            </Popup>
                        </Marker>
                    ))}
                </MapContainer>
            </div>
        </div>
    );
}
