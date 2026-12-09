// Mapa muscular: corpo de frente e de costas, cada região colorida pelo número de séries feitas
const REGIAO = {
  'Quadríceps': 'quad', 'Glúteos': 'glut', 'Glúteo médio': 'glut', 'Abdutores': 'glut', 'Adutores': 'quad', 'Posterior de coxa': 'post',
  'Panturrilhas': 'pant', 'Costas': 'costas', 'Bíceps': 'biceps', 'Antebraço': 'biceps', 'Tríceps': 'triceps',
  'Peito': 'peito', 'Ombros': 'ombros', 'Abdômen': 'abd', 'Oblíquos': 'abd', 'Core': 'abd',
}

export function seriesPorRegiao(series, exPorId) {
  const c = {}
  for (const s of series) {
    const ex = exPorId[s.exercicio_id]
    if (!ex) continue
    const regs = new Set(ex.grupos.map((g) => REGIAO[g]).filter(Boolean))
    regs.forEach((r) => (c[r] = (c[r] || 0) + 1))
  }
  return c
}

const BASE = '#e6e1d8'
function cor(n, max) {
  if (!n) return BASE
  const f = n / max
  return f > 0.66 ? '#e8743b' : f > 0.33 ? '#f2a47a' : '#f6cfb8'
}

function Corpo({ costas, c, max }) {
  const f = (r) => cor(c[r], max)
  const pele = '#d9d4ca'
  return (
    <svg viewBox="0 0 120 250" aria-hidden="true">
      <circle cx="60" cy="20" r="14" fill={pele} />
      <rect x="53" y="33" width="14" height="10" rx="4" fill={pele} />
      {/* ombros */}
      <ellipse cx="33" cy="52" rx="12" ry="10" fill={f('ombros')} />
      <ellipse cx="87" cy="52" rx="12" ry="10" fill={f('ombros')} />
      {/* tronco */}
      {costas ? (
        <>
          <path d="M42 46 Q60 40 78 46 L80 96 Q60 104 40 96 Z" fill={f('costas')} />
          <line x1="60" y1="46" x2="60" y2="100" stroke="#f5f3ee" strokeWidth="1.5" />
        </>
      ) : (
        <>
          <path d="M42 46 Q51 44 59 47 L59 70 Q49 72 41 66 Z" fill={f('peito')} />
          <path d="M78 46 Q69 44 61 47 L61 70 Q71 72 79 66 Z" fill={f('peito')} />
          <rect x="45" y="73" width="30" height="34" rx="7" fill={f('abd')} />
        </>
      )}
      {costas && <rect x="45" y="98" width="30" height="10" rx="4" fill={pele} />}
      {/* braços */}
      <rect x="20" y="60" width="13" height="34" rx="6.5" fill={f(costas ? 'triceps' : 'biceps')} />
      <rect x="87" y="60" width="13" height="34" rx="6.5" fill={f(costas ? 'triceps' : 'biceps')} />
      <rect x="18" y="96" width="11" height="34" rx="5.5" fill={pele} />
      <rect x="91" y="96" width="11" height="34" rx="5.5" fill={pele} />
      {/* quadril / glúteos */}
      {costas ? (
        <>
          <ellipse cx="50" cy="120" rx="12" ry="12" fill={f('glut')} />
          <ellipse cx="70" cy="120" rx="12" ry="12" fill={f('glut')} />
        </>
      ) : (
        <path d="M42 108 L78 108 L76 124 L44 124 Z" fill={pele} />
      )}
      {/* coxas */}
      <rect x="40" y={costas ? 132 : 125} width="17" height={costas ? 46 : 54} rx="8" fill={f(costas ? 'post' : 'quad')} />
      <rect x="63" y={costas ? 132 : 125} width="17" height={costas ? 46 : 54} rx="8" fill={f(costas ? 'post' : 'quad')} />
      {/* pernas */}
      <rect x="42" y="183" width="13" height="50" rx="6.5" fill={costas ? f('pant') : pele} />
      <rect x="65" y="183" width="13" height="50" rx="6.5" fill={costas ? f('pant') : pele} />
    </svg>
  )
}

export default function MapaMuscular({ contagem }) {
  const max = Math.max(1, ...Object.values(contagem))
  const top = Object.entries(contagem).sort((a, b) => b[1] - a[1]).slice(0, 3)
  const nomes = { quad: 'Quadríceps', glut: 'Glúteos', post: 'Posterior', pant: 'Panturrilhas', costas: 'Costas', biceps: 'Bíceps', triceps: 'Tríceps', peito: 'Peito', ombros: 'Ombros', abd: 'Abdômen' }
  return (
    <>
      <div className="mapa">
        <Corpo c={contagem} max={max} />
        <Corpo costas c={contagem} max={max} />
        <div className="legenda">
          <span><i style={{ background: '#e8743b' }} />Alto</span>
          <span><i style={{ background: '#f2a47a' }} />Médio</span>
          <span><i style={{ background: '#f6cfb8' }} />Baixo</span>
          <span><i style={{ background: BASE }} />Sem treino</span>
        </div>
      </div>
      <p className="muted pequeno">
        {top.length ? `Mais trabalhados nos últimos 30 dias: ${top.map(([k, v]) => `${nomes[k]} (${v} séries)`).join(', ')}.` : 'Registre séries nos treinos para ver quais músculos você está trabalhando.'}
      </p>
    </>
  )
}
