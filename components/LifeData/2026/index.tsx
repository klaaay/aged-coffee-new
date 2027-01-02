'use client'

import { LifeDataTable } from '../Table'
import { booksAndMediaData, dietAndExerciseData, sleepDataApp } from './helper'

export const SleepTableApp2026 = () => {
  return (
    <LifeDataTable headers={sleepDataApp.headers} months={sleepDataApp.months} type="sleep-app" />
  )
}

export const DietAndExerciseTable2026 = () => {
  return (
    <LifeDataTable
      headers={dietAndExerciseData.headers}
      months={dietAndExerciseData.months}
      type="diet-exercise"
    />
  )
}

export const BooksAndMediaTable2026 = () => {
  return (
    <LifeDataTable
      headers={booksAndMediaData.headers}
      months={booksAndMediaData.months}
      type="books-media"
    />
  )
}
