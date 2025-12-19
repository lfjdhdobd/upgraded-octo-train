import React from 'react'
import { Input } from './input'
import { Label } from './label'

interface DatePickerWithRangeProps {
  date: { from: Date | null, to: Date | null }
  onDateChange: (range: { from: Date | null, to: Date | null }) => void
}

export function DatePickerWithRange({ date, onDateChange }: DatePickerWithRangeProps) {
  return (
    <div className="space-y-2">
      <div className="grid grid-cols-2 gap-2">
        <div>
          <Label className="text-xs">From</Label>
          <Input
            type="date"
            value={date.from ? date.from.toISOString().split('T')[0] : ''}
            onChange={(e) => onDateChange({
              ...date,
              from: e.target.value ? new Date(e.target.value) : null
            })}
          />
        </div>
        <div>
          <Label className="text-xs">To</Label>
          <Input
            type="date"
            value={date.to ? date.to.toISOString().split('T')[0] : ''}
            onChange={(e) => onDateChange({
              ...date,
              to: e.target.value ? new Date(e.target.value) : null
            })}
          />
        </div>
      </div>
    </div>
  )
}