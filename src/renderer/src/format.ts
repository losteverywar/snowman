const nf = new Intl.NumberFormat('en-GB')
export const gb = (mb: number) => `${(mb / 1024).toFixed(1)} GB`
export const size = (mb: number) => (mb >= 1024 ? gb(mb) : `${Math.round(mb)} MB`)
export const count = (n: number) => nf.format(n)
export const time = (t: number) => new Date(t).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })
export const date = (t: number | string) => new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
