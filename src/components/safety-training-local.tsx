import React, { useState, useEffect } from 'react'
import { Button } from './ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from './ui/card'
import { Badge } from './ui/badge'
import { Progress } from './ui/progress'
import { Tabs, TabsContent, TabsList, TabsTrigger } from './ui/tabs'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from './ui/dialog'
import { Input } from './ui/input'
import { Label } from './ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './ui/select'
import { Alert, AlertDescription } from './ui/alert'
import { 
  BookOpen, 
  Award, 
  Clock, 
  CheckCircle, 
  AlertTriangle, 
  Calendar,
  Play,
  Users,
  Target,
  Loader2
} from 'lucide-react'

interface TrainingRecord {
  id: string
  course_name: string
  course_type: string
  completion_date: string
  expiry_date: string
  score: number
  instructor: string
  status: string
  created_at: string
}

interface SafetyTrainingProps {
  userId: string
}

export function SafetyTrainingLocal({ userId }: SafetyTrainingProps) {
  const [training, setTraining] = useState<TrainingRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [dialogOpen, setDialogOpen] = useState(false)
  const [submitting, setSubmitting] = useState(false)

  const [formData, setFormData] = useState({
    course_name: '',
    course_type: '',
    completion_date: new Date().toISOString().split('T')[0],
    expiry_date: '',
    score: 100,
    instructor: '',
    status: 'completed'
  })

  const courseTypes = [
    'Fire Safety',
    'First Aid/CPR',
    'Chemical Handling',
    'Confined Space Entry',
    'Fall Protection',
    'Electrical Safety',
    'Emergency Response',
    'Personal Protective Equipment',
    'Hazard Communication',
    'Environmental Awareness',
    'Ergonomics',
    'Machine Safety',
    'Respiratory Protection',
    'Lockout/Tagout',
    'Incident Investigation'
  ]

  const availableCourses = [
    {
      title: 'Fire Safety and Emergency Response',
      duration: '2 hours',
      level: 'Basic',
      description: 'Learn fire prevention, evacuation procedures, and emergency response protocols.',
      required: true
    },
    {
      title: 'First Aid and CPR Certification',
      duration: '8 hours',
      level: 'Intermediate',
      description: 'Comprehensive training in emergency medical response and CPR techniques.',
      required: true
    },
    {
      title: 'Chemical Safety and MSDS',
      duration: '3 hours',
      level: 'Intermediate',
      description: 'Understanding chemical hazards, proper handling, and safety data sheets.',
      required: false
    },
    {
      title: 'Confined Space Entry',
      duration: '6 hours',
      level: 'Advanced',
      description: 'Specialized training for working in confined spaces safely.',
      required: false
    },
    {
      title: 'Fall Protection Systems',
      duration: '4 hours',
      level: 'Intermediate',
      description: 'Proper use of fall protection equipment and systems.',
      required: false
    },
    {
      title: 'Environmental Awareness',
      duration: '1.5 hours',
      level: 'Basic',
      description: 'Understanding environmental impacts and sustainable practices.',
      required: true
    }
  ]

  const fetchTraining = () => {
    try {
      const storedTraining = JSON.parse(localStorage.getItem(`training_${userId}`) || '[]')
      setTraining(storedTraining)
    } catch (err) {
      setError('Failed to load training records')
      console.error('Training fetch error:', err)
    } finally {
      setLoading(false)
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setSubmitting(true)

    try {
      const newTraining = {
        id: `training_${Date.now()}`,
        ...formData,
        created_at: new Date().toISOString()
      }

      const existingTraining = JSON.parse(localStorage.getItem(`training_${userId}`) || '[]')
      const updatedTraining = [newTraining, ...existingTraining]
      
      localStorage.setItem(`training_${userId}`, JSON.stringify(updatedTraining))
      setTraining(updatedTraining)
      
      setDialogOpen(false)
      setFormData({
        course_name: '',
        course_type: '',
        completion_date: new Date().toISOString().split('T')[0],
        expiry_date: '',
        score: 100,
        instructor: '',
        status: 'completed'
      })
    } catch (err) {
      setError('Failed to create training record')
      console.error('Training creation error:', err)
    } finally {
      setSubmitting(false)
    }
  }

  useEffect(() => {
    fetchTraining()
  }, [userId])

  const getStatusColor = (status: string) => {
    switch (status.toLowerCase()) {
      case 'completed': return 'bg-green-100 text-green-800'
      case 'in-progress': return 'bg-blue-100 text-blue-800'
      case 'expired': return 'bg-red-100 text-red-800'
      case 'scheduled': return 'bg-yellow-100 text-yellow-800'
      default: return 'bg-gray-100 text-gray-800'
    }
  }

  const getLevelColor = (level: string) => {
    switch (level.toLowerCase()) {
      case 'basic': return 'bg-green-100 text-green-800'
      case 'intermediate': return 'bg-yellow-100 text-yellow-800'
      case 'advanced': return 'bg-red-100 text-red-800'
      default: return 'bg-gray-100 text-gray-800'
    }
  }

  const isExpiringSoon = (expiryDate: string) => {
    if (!expiryDate) return false
    const expiry = new Date(expiryDate)
    const thirtyDaysFromNow = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)
    return expiry <= thirtyDaysFromNow
  }

  const completedCourses = training.filter(t => t.status === 'completed').length
  const requiredCourses = availableCourses.filter(c => c.required).length
  const completionRate = requiredCourses > 0 ? (completedCourses / requiredCourses) * 100 : 0

  if (loading) {
    return (
      <div className="flex items-center justify-center p-8">
        <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Training Overview */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Completed Courses</CardTitle>
            <CheckCircle className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{completedCourses}</div>
            <p className="text-xs text-muted-foreground">
              Training certifications
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Completion Rate</CardTitle>
            <Target className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{completionRate.toFixed(0)}%</div>
            <Progress value={completionRate} className="mt-2" />
            <p className="text-xs text-muted-foreground mt-2">
              Required courses completed
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Expiring Soon</CardTitle>
            <AlertTriangle className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {training.filter(t => t.expiry_date && isExpiringSoon(t.expiry_date)).length}
            </div>
            <p className="text-xs text-muted-foreground">
              Next 30 days
            </p>
          </CardContent>
        </Card>
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertTriangle className="h-4 w-4" />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      <Tabs defaultValue="my-training" className="w-full">
        <TabsList className="grid w-full grid-cols-3">
          <TabsTrigger value="my-training">My Training</TabsTrigger>
          <TabsTrigger value="available">Available Courses</TabsTrigger>
          <TabsTrigger value="schedule">Schedule Training</TabsTrigger>
        </TabsList>

        <TabsContent value="my-training" className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-medium">Training Records</h3>
            <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
              <DialogTrigger asChild>
                <Button>
                  <Award className="mr-2 h-4 w-4" />
                  Add Training Record
                </Button>
              </DialogTrigger>
              <DialogContent className="sm:max-w-[425px]">
                <DialogHeader>
                  <DialogTitle>Add Training Record</DialogTitle>
                  <DialogDescription>
                    Record a completed training session or certification.
                  </DialogDescription>
                </DialogHeader>
                <form onSubmit={handleSubmit} className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="course_name">Course Name</Label>
                    <Input
                      id="course_name"
                      value={formData.course_name}
                      onChange={(e) => setFormData({...formData, course_name: e.target.value})}
                      required
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="course_type">Course Type</Label>
                    <Select 
                      value={formData.course_type} 
                      onValueChange={(value) => setFormData({...formData, course_type: value})}
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Select course type" />
                      </SelectTrigger>
                      <SelectContent>
                        {courseTypes.map((type) => (
                          <SelectItem key={type} value={type}>{type}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="completion_date">Completion Date</Label>
                      <Input
                        id="completion_date"
                        type="date"
                        value={formData.completion_date}
                        onChange={(e) => setFormData({...formData, completion_date: e.target.value})}
                        required
                      />
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="expiry_date">Expiry Date</Label>
                      <Input
                        id="expiry_date"
                        type="date"
                        value={formData.expiry_date}
                        onChange={(e) => setFormData({...formData, expiry_date: e.target.value})}
                      />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="instructor">Instructor/Provider</Label>
                    <Input
                      id="instructor"
                      value={formData.instructor}
                      onChange={(e) => setFormData({...formData, instructor: e.target.value})}
                      placeholder="Training provider or instructor name"
                    />
                  </div>

                  <DialogFooter>
                    <Button type="submit" disabled={submitting}>
                      {submitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                      Add Record
                    </Button>
                  </DialogFooter>
                </form>
              </DialogContent>
            </Dialog>
          </div>

          {training.length === 0 ? (
            <Card>
              <CardContent className="text-center py-8">
                <BookOpen className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                <h3 className="text-lg font-medium text-gray-900 mb-2">No Training Records</h3>
                <p className="text-gray-600 mb-4">Start by adding your completed training certifications.</p>
                <Button onClick={() => setDialogOpen(true)}>
                  Add First Record
                </Button>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-3">
              {training.map((record) => (
                <Card key={record.id}>
                  <CardContent className="pt-6">
                    <div className="flex items-start justify-between">
                      <div className="flex-1">
                        <h4 className="font-medium text-lg mb-2">{record.course_name}</h4>
                        <div className="flex items-center space-x-4 text-sm text-gray-600 mb-3">
                          <span className="flex items-center">
                            <Calendar className="h-4 w-4 mr-1" />
                            Completed: {new Date(record.completion_date).toLocaleDateString()}
                          </span>
                          {record.expiry_date && (
                            <span className="flex items-center">
                              <Clock className="h-4 w-4 mr-1" />
                              Expires: {new Date(record.expiry_date).toLocaleDateString()}
                            </span>
                          )}
                          {record.instructor && (
                            <span className="flex items-center">
                              <Users className="h-4 w-4 mr-1" />
                              {record.instructor}
                            </span>
                          )}
                        </div>
                        <div className="flex items-center space-x-2">
                          <Badge className={getStatusColor(record.status)}>
                            {record.status}
                          </Badge>
                          {record.course_type && (
                            <Badge variant="outline">
                              {record.course_type}
                            </Badge>
                          )}
                          {record.expiry_date && isExpiringSoon(record.expiry_date) && (
                            <Badge className="bg-amber-100 text-amber-800">
                              <AlertTriangle className="h-3 w-3 mr-1" />
                              Expiring Soon
                            </Badge>
                          )}
                        </div>
                      </div>
                      {record.score && (
                        <div className="text-right">
                          <div className="text-2xl font-bold text-green-600">{record.score}%</div>
                          <div className="text-sm text-gray-600">Score</div>
                        </div>
                      )}
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="available" className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {availableCourses.map((course, index) => (
              <Card key={index}>
                <CardHeader>
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <CardTitle className="text-lg">{course.title}</CardTitle>
                      <CardDescription className="mt-2">{course.description}</CardDescription>
                    </div>
                    {course.required && (
                      <Badge className="bg-red-100 text-red-800">Required</Badge>
                    )}
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="flex items-center justify-between mb-4">
                    <div className="flex items-center space-x-4 text-sm text-gray-600">
                      <span className="flex items-center">
                        <Clock className="h-4 w-4 mr-1" />
                        {course.duration}
                      </span>
                      <Badge className={getLevelColor(course.level)} variant="outline">
                        {course.level}
                      </Badge>
                    </div>
                  </div>
                  <Button className="w-full" variant="outline">
                    <Play className="mr-2 h-4 w-4" />
                    Start Course
                  </Button>
                </CardContent>
              </Card>
            ))}
          </div>
        </TabsContent>

        <TabsContent value="schedule" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Schedule Training Session</CardTitle>
              <CardDescription>
                Book upcoming training sessions with certified instructors
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="text-center py-8">
                <Calendar className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                <h3 className="text-lg font-medium text-gray-900 mb-2">Training Scheduler</h3>
                <p className="text-gray-600 mb-4">
                  Contact your HSE coordinator to schedule upcoming training sessions.
                </p>
                <div className="space-y-2 text-sm text-gray-600">
                  <p>HSE Training Office: ext. 2100</p>
                  <p>Email: training@company.com</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  )
}