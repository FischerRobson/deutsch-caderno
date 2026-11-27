import { NavLink, useLocation } from 'react-router'

type Props = { onMenu: () => void; menuOpen: boolean }

const icon = {
  lessons: 'M4 5.5A1.5 1.5 0 0 1 5.5 4H11v16H5.5A1.5 1.5 0 0 1 4 18.5zM13 4h5.5A1.5 1.5 0 0 1 20 5.5v13a1.5 1.5 0 0 1-1.5 1.5H13z',
  numbers: 'M9 4 7 20M17 4l-2 16M4 9h16M3.5 15h16',
  practice: 'M13 3 5 13.5h6L10 21l8-10.5h-6z',
  progress: 'M4 19h16M6 16l4-5 3 3 5-7',
  menu: 'M4 7h16M4 12h16M4 17h16',
}

function Icon({ d }: { d: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d={d} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

export function BottomNav({ onMenu, menuOpen }: Props) {
  const location = useLocation()
  const inLessons = location.pathname === '/' || location.pathname.startsWith('/lessons')
  return (
    <nav className="bottom-nav" aria-label="Navegação principal">
      <NavLink to="/" className={`bottom-item${inLessons && !menuOpen ? ' active' : ''}`}>
        <Icon d={icon.lessons} />
        <span>Lições</span>
      </NavLink>
      <NavLink to="/treino" className={({ isActive }) => `bottom-item${isActive && !menuOpen ? ' active' : ''}`}>
        <Icon d={icon.practice} />
        <span>Treino</span>
      </NavLink>
      <NavLink to="/numbers" className={({ isActive }) => `bottom-item${isActive && !menuOpen ? ' active' : ''}`}>
        <Icon d={icon.numbers} />
        <span>Números</span>
      </NavLink>
      <NavLink to="/progress" className={({ isActive }) => `bottom-item${isActive && !menuOpen ? ' active' : ''}`}>
        <Icon d={icon.progress} />
        <span>Progresso</span>
      </NavLink>
      <button type="button" className={`bottom-item${menuOpen ? ' active' : ''}`} aria-expanded={menuOpen} onClick={onMenu}>
        <Icon d={icon.menu} />
        <span>Menu</span>
      </button>
    </nav>
  )
}
