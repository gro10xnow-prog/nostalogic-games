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
        <div className="flex min-h-screen items-center justify-center bg-[#070B12] p-6 text-white">
          <div className="max-w-md rounded-2xl border border-white/15 bg-[#0B111C] p-6 text-center">
            <p className="font-display text-xs font-semibold tracking-widest text-[#00F0FF] uppercase">
              Nostalogic Games
            </p>
            <h1 className="mt-2 font-display text-xl font-bold">
              Something went wrong
            </h1>
            <p className="mt-2 text-xs text-white/65">{this.state.message}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-4 cursor-pointer rounded-xl bg-[#00DF89] px-4 py-2 font-display text-xs font-bold text-[#070B12] uppercase"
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
