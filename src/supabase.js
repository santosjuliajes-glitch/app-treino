import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL || 'https://ihnwolxvaldqudqckwbi.supabase.co'
const key = import.meta.env.VITE_SUPABASE_KEY || 'sb_publishable_VS9F-LgD50dvE_0o3BJXmg_P-HSQ38y'

export const supabase = createClient(url, key, { auth: { persistSession: true, autoRefreshToken: true } })
