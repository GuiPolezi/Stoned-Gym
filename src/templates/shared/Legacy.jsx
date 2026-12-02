import Home from '../../pages/Home'
import Diet from '../../pages/Diet'
import Profile from '../../pages/Profile'
import { Gym, Run } from '../../pages/Training'

const PAGES = { home: Home, gym: Gym, run: Run, diet: Diet, profile: Profile }

/**
 * Tela que o template ainda não redesenhou: a página atual do app, funcional, dentro do novo shell.
 * Os tokens do template (cores, fontes) valem aqui também, porque as páginas usam as mesmas variáveis.
 */
export default function Legacy({ screen, go }) {
  const Page = PAGES[screen] || Home
  return (
    <div className="tpl-legacy">
      <p className="tpl-legacy-note" role="note">Esta tela ainda está no design atual. Ela funciona, mas não faz parte da proposta do template.</p>
      <Page go={go} />
    </div>
  )
}
