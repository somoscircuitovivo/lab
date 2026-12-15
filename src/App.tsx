// SPDX-License-Identifier: GPL-3.0-or-later
import { useState } from 'react'
import marchaParo from '../ejemplos/marcha-paro.esq.json?raw'
import { leerEsquema, type Esquema } from './modelo/esquema'

export default function App() {
  const [esquema, setEsquema] = useState<Esquema>(() => leerEsquema(marchaParo))
  const [error, setError] = useState<string | null>(null)

  async function abrir(ev: React.ChangeEvent<HTMLInputElement>) {
    const fichero = ev.target.files?.[0]
    if (!fichero) return
    try {
      setEsquema(leerEsquema(await fichero.text()))
      setError(null)
    } catch (e) {
      setError((e as Error).message)
    }
  }

  return (
    <>
      <header>
        <h1>Circuito Vivo Lab</h1>
        <label>
          Abrir esquema… <input type="file" accept=".json,.esq.json" onChange={abrir} />
        </label>
      </header>
      <main>
        <p className="aviso">Versión en construcción. El editor y la simulación llegan en los próximos días.</p>
        {error && <p className="error">{error}</p>}
        <h2>{esquema.meta.titulo}</h2>
        {esquema.meta.descripcion && <p>{esquema.meta.descripcion}</p>}
        <table>
          <thead>
            <tr><th>Referencia</th><th>Tipo</th><th>Partes dibujadas</th></tr>
          </thead>
          <tbody>
            {esquema.componentes.map((c) => (
              <tr key={c.id}>
                <td>{c.etiqueta ?? c.id}</td>
                <td>{c.tipo.replaceAll('_', ' ')}</td>
                <td>
                  {esquema.elementos
                    .filter((e) => e.componente === c.id)
                    .map((e) => `${e.parte.replaceAll('_', ' ')} (${e.hoja})`)
                    .join(', ')}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </main>
    </>
  )
}
