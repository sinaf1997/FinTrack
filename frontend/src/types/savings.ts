export interface SavingsGoal {
  id: string
  name: string
  targetAmount: number
  targetDate: string | null
  saved: number
  remaining: number
  percent: number
  completed: boolean
  daysLeft: number | null
  createdAt: string
}

export type ContributionStorageMethod = 'cash' | 'bank' | 'person' | 'other'

export interface SavingsContribution {
  id: string
  amount: number
  contributedAt: string
  storageMethod: ContributionStorageMethod
  bankName: string | null
  personName: string | null
  storageDescription: string | null
  note: string | null
}

export interface SavingsGoalDetail extends SavingsGoal {
  contributions: SavingsContribution[]
}

export interface SavingsResponse {
  goals: SavingsGoal[]
  totals: { saved: number; target: number; goalsCount: number }
}

export interface SavingsGoalInput {
  name: string
  targetAmount: number
  targetDate?: string | null
}
