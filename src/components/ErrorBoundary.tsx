import { Component, type ErrorInfo, type ReactNode } from 'react'

interface Props {
  children: ReactNode
}

interface State {
  hasError: boolean
  message: string
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false, message: '' }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error.message || 'Unexpected error' }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('[Nostalogic ErrorBoundary]', error, info.componentStack)
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="bg-alpana-dots flex min-h-screen items-center justify-center bg-[#FFF3DC] p-6 text-[#241E33]">
          <div className="festival-panel max-w-md p-6 text-center">
            <p className="text-xs font-bold tracking-[0.2em] text-[#E93A7D] uppercase">
              Nostalogic Games
            </p>
            <h1 className="mt-2 font-display text-2xl font-extrabold">
              Something went wrong
            </h1>
            <p className="mt-2 text-sm text-[#241E33]/75">{this.state.message}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="btn-festival btn-festival-pink mt-5 px-5 py-2 text-xs uppercase"
            >
              Reload
            </button>
          </div>
        </div>
      )
    }
    return this.props.children
  }
}
