import React, { useState } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from './ui/card'
import { Badge } from './ui/badge'
import { Button } from './ui/button'
import { Tabs, TabsContent, TabsList, TabsTrigger } from './ui/tabs'
import { Alert, AlertDescription } from './ui/alert'
import { Separator } from './ui/separator'
import { 
  Phone, 
  AlertTriangle, 
  Shield, 
  Heart, 
  Flame, 
  Zap, 
  Droplets,
  Building,
  PhoneCall,
  MapPin,
  Clock,
  Users,
  FileText,
  Eye,
  Wind
} from 'lucide-react'

interface EmergencyProceduresProps {
  userId: string
}

export function EmergencyProceduresLocal({ userId }: EmergencyProceduresProps) {
  const emergencyProcedures = [
    {
      id: 'fire',
      title: 'Fire Emergency',
      icon: <Flame className="h-6 w-6 text-red-600" />,
      color: 'border-red-200 bg-red-50',
      steps: [
        'RACE: Rescue, Alarm, Confine, Evacuate',
        'Activate the fire alarm immediately',
        'Evacuate the area using the nearest safe exit',
        'Close doors behind you to contain the fire',
        'Proceed to the designated assembly point',
        'Report to your floor warden for headcount',
        'Do not use elevators during evacuation',
        'Do not re-enter the building until authorized'
      ]
    },
    {
      id: 'medical',
      title: 'Medical Emergency',
      icon: <Heart className="h-6 w-6 text-red-600" />,
      color: 'border-red-200 bg-red-50',
      steps: [
        'Assess the scene for safety before approaching',
        'Call 911 immediately if life-threatening',
        'Check if the person is conscious and breathing',
        'Apply first aid if trained and safe to do so',
        'Contact the on-site first aid team',
        'Stay with the injured person until help arrives',
        'Do not move injured person unless necessary',
        'Document the incident for reporting'
      ]
    },
    {
      id: 'spill',
      title: 'Chemical Spill',
      icon: <Droplets className="h-6 w-6 text-orange-600" />,
      color: 'border-orange-200 bg-orange-50',
      steps: [
        'Alert people in the immediate area',
        'Identify the spilled chemical if safe to do so',
        'Evacuate the area if vapors are present',
        'Contact the Environmental Response Team',
        'Ventilate the area if safe to do so',
        'Use appropriate spill kit for cleanup',
        'Wear proper PPE before cleanup attempts',
        'Report the incident to HSE department'
      ]
    },
    {
      id: 'electrical',
      title: 'Electrical Emergency',
      icon: <Zap className="h-6 w-6 text-yellow-600" />,
      color: 'border-yellow-200 bg-yellow-50',
      steps: [
        'Do not touch the victim if still in contact with electricity',
        'Turn off the power source at the main switch',
        'Use a non-conductive object to separate victim from source',
        'Call 911 immediately',
        'Begin CPR if trained and victim is not breathing',
        'Treat for burns and shock',
        'Keep victim warm and lying down',
        'Do not use water near electrical equipment'
      ]
    },
    {
      id: 'evacuation',
      title: 'Building Evacuation',
      icon: <Building className="h-6 w-6 text-blue-600" />,
      color: 'border-blue-200 bg-blue-50',
      steps: [
        'Listen for evacuation announcements',
        'Stop work immediately and secure sensitive materials',
        'Leave by the nearest safe exit route',
        'Use stairs, never elevators',
        'Assist people with disabilities if needed',
        'Proceed to the designated assembly area',
        'Report to your floor warden for accountability',
        'Remain at assembly point until all-clear is given'
      ]
    },
    {
      id: 'weather',
      title: 'Severe Weather',
      icon: <Wind className="h-6 w-6 text-gray-600" />,
      color: 'border-gray-200 bg-gray-50',
      steps: [
        'Monitor weather alerts and warnings',
        'Move to the designated shelter area',
        'Stay away from windows and exterior walls',
        'Avoid using elevators during severe weather',
        'Wait for all-clear from emergency coordinators',
        'Report any damage to facilities management',
        'Do not leave shelter until authorized',
        'Check on colleagues and report injuries'
      ]
    }
  ]

  const assemblyPoints = [
    { id: 1, name: 'Primary Assembly Point', location: 'North Parking Lot', capacity: '500 people' },
    { id: 2, name: 'Secondary Assembly Point', location: 'South Parking Lot', capacity: '300 people' },
    { id: 3, name: 'Emergency Assembly Point', location: 'East Field Area', capacity: '200 people' }
  ]

  const emergencyTeam = [
    { role: 'Emergency Coordinator', name: 'John Smith', ext: '2100' },
    { role: 'Fire Warden - Building A', name: 'Sarah Johnson', ext: '2101' },
    { role: 'Fire Warden - Building B', name: 'Mike Wilson', ext: '2102' },
    { role: 'First Aid Team Leader', name: 'Dr. Emily Davis', ext: '2103' },
    { role: 'Security Supervisor', name: 'Tom Brown', ext: '2911' },
    { role: 'Facilities Manager', name: 'Lisa Garcia', ext: '2300' }
  ]

  const emergencyContacts = [
    { id: 1, name: 'Emergency Services', number: '911', type: 'emergency' },
    { id: 2, name: 'Security Office', number: 'ext. 2911', type: 'internal' },
    { id: 3, name: 'HSE Manager', number: 'ext. 2100', type: 'internal' },
    { id: 4, name: 'Fire Department', number: '911', type: 'emergency' },
    { id: 5, name: 'Medical Emergency', number: '911', type: 'emergency' },
    { id: 6, name: 'Environmental Hotline', number: 'ext. 2200', type: 'internal' },
    { id: 7, name: 'Facility Manager', number: 'ext. 2300', type: 'internal' },
    { id: 8, name: 'Poison Control', number: '1-800-222-1222', type: 'emergency' }
  ]

  const callEmergency = (number: string) => {
    if (number.startsWith('ext.')) {
      // Internal extension - would integrate with office phone system
      alert(`Calling internal extension: ${number}`)
    } else {
      // External number
      window.open(`tel:${number}`, '_self')
    }
  }

  return (
    <div className="space-y-6">
      {/* Emergency Quick Actions */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Button 
          variant="destructive" 
          className="h-20 flex flex-col space-y-2"
          onClick={() => callEmergency('911')}
        >
          <Phone className="h-6 w-6" />
          <span>Call 911</span>
        </Button>
        <Button 
          variant="outline" 
          className="h-20 flex flex-col space-y-2 border-red-200 hover:bg-red-50"
          onClick={() => callEmergency('ext. 2911')}
        >
          <Shield className="h-6 w-6 text-red-600" />
          <span>Security</span>
        </Button>
        <Button 
          variant="outline" 
          className="h-20 flex flex-col space-y-2 border-blue-200 hover:bg-blue-50"
          onClick={() => callEmergency('ext. 2100')}
        >
          <Heart className="h-6 w-6 text-blue-600" />
          <span>First Aid</span>
        </Button>
        <Button 
          variant="outline" 
          className="h-20 flex flex-col space-y-2 border-orange-200 hover:bg-orange-50"
          onClick={() => callEmergency('ext. 2200')}
        >
          <Droplets className="h-6 w-6 text-orange-600" />
          <span>Spill Response</span>
        </Button>
      </div>

      <Tabs defaultValue="procedures" className="w-full">
        <TabsList className="grid w-full grid-cols-4">
          <TabsTrigger value="procedures">Procedures</TabsTrigger>
          <TabsTrigger value="contacts">Contacts</TabsTrigger>
          <TabsTrigger value="locations">Locations</TabsTrigger>
          <TabsTrigger value="team">Emergency Team</TabsTrigger>
        </TabsList>

        <TabsContent value="procedures" className="space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {emergencyProcedures.map((procedure) => (
              <Card key={procedure.id} className={`${procedure.color} border-2`}>
                <CardHeader>
                  <div className="flex items-center space-x-3">
                    {procedure.icon}
                    <CardTitle className="text-lg">{procedure.title}</CardTitle>
                  </div>
                </CardHeader>
                <CardContent>
                  <ol className="space-y-2">
                    {procedure.steps.map((step, index) => (
                      <li key={index} className="flex items-start space-x-2">
                        <Badge variant="outline" className="min-w-6 h-6 flex items-center justify-center text-xs">
                          {index + 1}
                        </Badge>
                        <span className="text-sm">{step}</span>
                      </li>
                    ))}
                  </ol>
                </CardContent>
              </Card>
            ))}
          </div>
        </TabsContent>

        <TabsContent value="contacts" className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Emergency Services */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center space-x-2">
                  <Phone className="h-5 w-5 text-red-600" />
                  <span>Emergency Services</span>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {emergencyContacts.filter(c => c.type === 'emergency').map((contact) => (
                  <div key={contact.id} className="flex items-center justify-between p-3 border rounded-lg">
                    <div>
                      <h4 className="font-medium">{contact.name}</h4>
                      <p className="text-sm text-gray-600">Emergency Response</p>
                    </div>
                    <Button 
                      variant="destructive" 
                      size="sm"
                      onClick={() => callEmergency(contact.number)}
                    >
                      <PhoneCall className="h-4 w-4 mr-2" />
                      {contact.number}
                    </Button>
                  </div>
                ))}
              </CardContent>
            </Card>

            {/* Internal Contacts */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center space-x-2">
                  <Building className="h-5 w-5 text-blue-600" />
                  <span>Internal Contacts</span>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {emergencyContacts.filter(c => c.type === 'internal').map((contact) => (
                  <div key={contact.id} className="flex items-center justify-between p-3 border rounded-lg">
                    <div>
                      <h4 className="font-medium">{contact.name}</h4>
                      <p className="text-sm text-gray-600">Internal Emergency</p>
                    </div>
                    <Button 
                      variant="outline" 
                      size="sm"
                      onClick={() => callEmergency(contact.number)}
                    >
                      <PhoneCall className="h-4 w-4 mr-2" />
                      {contact.number}
                    </Button>
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="locations" className="space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Assembly Points */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center space-x-2">
                  <MapPin className="h-5 w-5 text-green-600" />
                  <span>Assembly Points</span>
                </CardTitle>
                <CardDescription>
                  Designated safe areas for emergency evacuation
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {assemblyPoints.map((point) => (
                  <div key={point.id} className="border rounded-lg p-4">
                    <h4 className="font-medium text-green-700">{point.name}</h4>
                    <div className="flex items-center space-x-4 mt-2 text-sm text-gray-600">
                      <span className="flex items-center">
                        <MapPin className="h-4 w-4 mr-1" />
                        {point.location}
                      </span>
                      <span className="flex items-center">
                        <Users className="h-4 w-4 mr-1" />
                        {point.capacity}
                      </span>
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>

            {/* Emergency Equipment */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center space-x-2">
                  <Shield className="h-5 w-5 text-blue-600" />
                  <span>Emergency Equipment</span>
                </CardTitle>
                <CardDescription>
                  Location of emergency equipment and supplies
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-3">
                  <div className="flex items-center justify-between p-3 bg-red-50 rounded-lg">
                    <div className="flex items-center space-x-2">
                      <Flame className="h-4 w-4 text-red-600" />
                      <span className="font-medium">Fire Extinguishers</span>
                    </div>
                    <Badge variant="outline">All floors</Badge>
                  </div>
                  
                  <div className="flex items-center justify-between p-3 bg-green-50 rounded-lg">
                    <div className="flex items-center space-x-2">
                      <Heart className="h-4 w-4 text-green-600" />
                      <span className="font-medium">First Aid Stations</span>
                    </div>
                    <Badge variant="outline">Main floors</Badge>
                  </div>
                  
                  <div className="flex items-center justify-between p-3 bg-blue-50 rounded-lg">
                    <div className="flex items-center space-x-2">
                      <Eye className="h-4 w-4 text-blue-600" />
                      <span className="font-medium">Eyewash Stations</span>
                    </div>
                    <Badge variant="outline">Lab areas</Badge>
                  </div>
                  
                  <div className="flex items-center justify-between p-3 bg-yellow-50 rounded-lg">
                    <div className="flex items-center space-x-2">
                      <Droplets className="h-4 w-4 text-yellow-600" />
                      <span className="font-medium">Spill Kits</span>
                    </div>
                    <Badge variant="outline">Chemical areas</Badge>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Evacuation Map */}
          <Card>
            <CardHeader>
              <CardTitle>Emergency Evacuation Routes</CardTitle>
              <CardDescription>
                Familiarize yourself with evacuation routes from your work area
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="bg-gray-100 rounded-lg p-8 text-center">
                <FileText className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                <h3 className="text-lg font-medium text-gray-900 mb-2">Evacuation Map</h3>
                <p className="text-gray-600 mb-4">
                  Detailed evacuation maps are posted on each floor near elevator banks and stairwells.
                </p>
                <Badge variant="outline">Check your nearest emergency exit</Badge>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="team" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center space-x-2">
                <Users className="h-5 w-5 text-purple-600" />
                <span>Emergency Response Team</span>
              </CardTitle>
              <CardDescription>
                Contact information for emergency response coordinators
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {emergencyTeam.map((member, index) => (
                  <div key={index} className="border rounded-lg p-4">
                    <h4 className="font-medium text-purple-700">{member.role}</h4>
                    <p className="text-gray-900 mt-1">{member.name}</p>
                    <div className="flex items-center justify-between mt-3">
                      <span className="text-sm text-gray-600">Extension: {member.ext}</span>
                      <Button 
                        variant="outline" 
                        size="sm"
                        onClick={() => callEmergency(`ext. ${member.ext}`)}
                      >
                        <PhoneCall className="h-4 w-4 mr-2" />
                        Call
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* Emergency Response Guidelines */}
          <Card>
            <CardHeader>
              <CardTitle>Emergency Response Guidelines</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <Alert>
                <AlertTriangle className="h-4 w-4" />
                <AlertDescription>
                  <strong>Remember:</strong> In any emergency, your safety is the top priority. 
                  Never put yourself at risk when trying to help others.
                </AlertDescription>
              </Alert>
              
              <div className="space-y-3">
                <div className="flex items-start space-x-3">
                  <Clock className="h-5 w-5 text-blue-600 mt-0.5" />
                  <div>
                    <h4 className="font-medium">Response Time</h4>
                    <p className="text-sm text-gray-600">
                      Emergency response team aims to respond within 3-5 minutes of notification.
                    </p>
                  </div>
                </div>
                
                <Separator />
                
                <div className="flex items-start space-x-3">
                  <FileText className="h-5 w-5 text-green-600 mt-0.5" />
                  <div>
                    <h4 className="font-medium">Incident Reporting</h4>
                    <p className="text-sm text-gray-600">
                      All emergencies must be reported through the HSE incident reporting system within 24 hours.
                    </p>
                  </div>
                </div>
                
                <Separator />
                
                <div className="flex items-start space-x-3">
                  <Users className="h-5 w-5 text-purple-600 mt-0.5" />
                  <div>
                    <h4 className="font-medium">Training</h4>
                    <p className="text-sm text-gray-600">
                      Monthly emergency drills are conducted. Participation is mandatory for all employees.
                    </p>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  )
}