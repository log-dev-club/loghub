import { useEffect, useRef, useState } from 'react'
import { Link, matchPath, useLocation, useNavigate } from 'react-router-dom'
import SearchBar from './SearchBar'
import NotificationBell from './NotificationBell'
import logo from '../asset/logo.png'
import type { UserProfile } from '../types'
import './Header.css'

interface HeaderProps {
  query: string
  onQueryChange: (value: string) => void
  user: UserProfile | null
}

function Header({ query, onQueryChange, user }: HeaderProps) {
  const [searchHidden, setSearchHidden] = useState(false)
  const lastScrollY = useRef(0)
  const navigate = useNavigate()
  const { pathname } = useLocation()
  // 게시물 상세·익명 건의함 화면에서는 게시물 검색창을 표시하지 않는다
  const showSearch = !matchPath('/posts/:id', pathname) && !matchPath('/suggestions', pathname)

  useEffect(() => {
    const handleScroll = () => {
      const currentY = window.scrollY
      if (currentY <= 8) {
        setSearchHidden(false)
      } else if (currentY > lastScrollY.current) {
        setSearchHidden(true)
      } else if (currentY < lastScrollY.current) {
        setSearchHidden(false)
      }
      lastScrollY.current = currentY
    }
    handleScroll()
    window.addEventListener('scroll', handleScroll, { passive: true })
    return () => window.removeEventListener('scroll', handleScroll)
  }, [])

  return (
    <>
      <div
        className={`site-header-group ${searchHidden ? 'search-hidden' : ''} ${showSearch ? '' : 'no-search'}`}
      >
        <header className="site-header">
          <div className="site-header__side" />
          <a className="site-header__logo" href="/">
            <img className="site-header__logo-image" src={logo} alt="destory" />
          </a>
          <div className="site-header__side site-header__side--right">
            {user ? (
              <>
                <NotificationBell />
                <Link className="site-header__admin-link" to="/suggestions">
                  건의함
                </Link>
                {(user.role === 'admin' || user.role === 'super_admin') && (
                  <Link className="site-header__admin-link" to="/admin">
                    관리자
                  </Link>
                )}
                <button
                  type="button"
                  className="site-header__profile"
                  aria-label="마이페이지로 이동"
                  title={user.nickname}
                  onClick={() => navigate('/me')}
                >
                  {user.avatarUrl ? (
                    <img className="site-header__avatar" src={user.avatarUrl} alt="" />
                  ) : (
                    <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
                      <circle cx="12" cy="8" r="4" fill="currentColor" />
                      <path fill="currentColor" d="M4 20c0-4.4 3.6-8 8-8s8 3.6 8 8v1H4z" />
                    </svg>
                  )}
                  <span className="site-header__nickname">{user.nickname}</span>
                </button>
              </>
            ) : (
              <Link className="site-header__login" to="/login">
                로그인
              </Link>
            )}
          </div>
        </header>
        {showSearch && (
          <div className="site-header__search-band">
            <SearchBar query={query} onQueryChange={onQueryChange} />
          </div>
        )}
      </div>
      <div
        className={`site-header-spacer ${showSearch ? '' : 'no-search'}`}
        aria-hidden="true"
      />
    </>
  )
}

export default Header
