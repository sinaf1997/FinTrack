import {
  ArrowDownLeft,
  Car,
  Coffee,
  Film,
  GraduationCap,
  HeartPulse,
  Home,
  ShoppingBag,
  Tag,
  Utensils,
  Wifi,
} from 'lucide-react'
import type { TransactionType } from '../types/transaction'

interface CategoryIconProps {
  name: string | null | undefined
  type: TransactionType
  size?: number
  showBackground?: boolean
}

export default function CategoryIcon({
  name,
  type,
  size = 40,
  showBackground = true,
}: CategoryIconProps) {
  const normalized = name?.toLowerCase() ?? ''
  let Icon = Tag
  if (type === 'income') {
    Icon = ArrowDownLeft
  } else if (/(food|dining|breakfast|lunch|dinner)/.test(normalized)) {
    Icon = Utensils
  } else if (/(transport|taxi|bus|fuel)/.test(normalized)) {
    Icon = Car
  } else if (normalized.includes('shopping')) {
    Icon = ShoppingBag
  } else if (normalized.includes('entertainment')) {
    Icon = Film
  } else if (/(education|books)/.test(normalized)) {
    Icon = GraduationCap
  } else if (/(accommodation|rent|housing)/.test(normalized)) {
    Icon = Home
  } else if (/(drinks|coffee)/.test(normalized)) {
    Icon = Coffee
  } else if (/(health|medical)/.test(normalized)) {
    Icon = HeartPulse
  } else if (/(internet|data)/.test(normalized)) {
    Icon = Wifi
  }

  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center rounded-xl ${
        showBackground
          ? type === 'income'
            ? 'bg-emerald-50 text-income'
            : 'bg-muted text-slate-500'
          : type === 'income'
            ? 'text-income'
            : 'text-slate-500'
      }`}
      style={{ width: size, height: size }}
      aria-hidden="true"
    >
      <Icon size={Math.round(size * 0.45)} strokeWidth={2} />
    </span>
  )
}
