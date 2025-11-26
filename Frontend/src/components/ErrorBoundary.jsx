import React from "react";
import { AlertTriangle, RefreshCw, RotateCcw, Mail, Bug } from "lucide-react";
import PropTypes from 'prop-types';

export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = {
      hasError: false,
      error: null,
      errorInfo: null,
      retryCount: 0,
      isReporting: false,
    };
  }

  static propTypes = {
    children: PropTypes.node.isRequired,
    fallback: PropTypes.func,
    title: PropTypes.string,
    message: PropTypes.string,
    onError: PropTypes.func,
    showSupport: PropTypes.bool,
    maxRetries: PropTypes.number,
  };

  static defaultProps = {
    showSupport: true,
    maxRetries: 5,
  };

  static getDerivedStateFromError() {

    return { hasError: true };
  }

  componentDidCatch(error, errorInfo) {
    // Use structured logging instead of console.error
    if (typeof window !== 'undefined' && window.logger) {
      window.logger.error('ErrorBoundary', 'Caught an error', { error, errorInfo });
    } else {
      console.error("ErrorBoundary caught an error:", error);
      console.error("Error info:", errorInfo);
    }

    this.setState({
      error: error,
      errorInfo: errorInfo,
    });

    // Anropa custom error handler om tillgänglig
    if (this.props.onError) {
      this.props.onError(error, errorInfo);
    }

    // Rapportera fel automatiskt
    this.reportError(error, errorInfo);
  }

  reportError = async (error, errorInfo) => {
    this.setState({ isReporting: true });

    try {
      const errorReport = {
        error: {
          message: error.message,
          stack: error.stack,
          name: error.name,
        },
        errorInfo: {
          componentStack: errorInfo.componentStack,
        },
        metadata: {
          timestamp: new Date().toISOString(),
          userAgent: navigator.userAgent,
          url: window.location.href,
          retryCount: this.state.retryCount,
          userId: this.getUserId(),
        },
      };

      // Skicka till monitoring service
      if (process.env.REACT_APP_SENTRY_DSN) {
        // Sentry integration
        // Sentry.captureException(error, { extra: errorReport });
      }

      // Skicka till egen error API
      await fetch('/api/errors', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(errorReport)
      });

    } catch (reportingError) {
      console.error('Failed to report error:', reportingError);
    } finally {
      this.setState({ isReporting: false });
    }
  };

  getUserId = () => {
    // Hämta user ID från localStorage eller context
    try {
      const user = JSON.parse(localStorage.getItem('user'));
      return user?.uid || 'anonymous';
    } catch {
      return 'anonymous';
    }
  };

  handleRetry = () => {
    this.setState(prevState => ({
      hasError: false,
      error: null,
      errorInfo: null,
      retryCount: prevState.retryCount + 1
    }));
  };

  handleReload = () => {
    window.location.reload();
  };

  handleGoHome = () => {
    window.location.href = '/';
  };

  getErrorSeverity = () => {
    const { retryCount } = this.state;
    if (retryCount === 0) return 'low';
    if (retryCount <= 2) return 'medium';
    return 'high';
  };

  renderErrorActions = () => {
    const { retryCount } = this.state;
    const { maxRetries, showSupport } = this.props;
    const severity = this.getErrorSeverity();

    return (
      <div className="space-y-3">
        {/* Primära åtgärder */}
        <div className="flex flex-col sm:flex-row gap-3">
          <button
            onClick={this.handleReload}
            className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors flex items-center justify-center"
          >
            <RefreshCw className="w-4 h-4 mr-2" />
            Ladda om sidan
          </button>

          <button
            onClick={this.handleRetry}
            disabled={retryCount >= maxRetries}
            className="flex-1 px-4 py-2 bg-gray-600 text-white rounded-lg hover:bg-gray-700 transition-colors disabled:bg-gray-400 disabled:cursor-not-allowed flex items-center justify-center"
          >
            <RotateCcw className="w-4 h-4 mr-2" />
            Försök igen {retryCount > 0 && `(${retryCount})`}
          </button>
        </div>

        {/* Sekundära åtgärder */}
        <div className="flex flex-col sm:flex-row gap-3">
          <button
            onClick={this.handleGoHome}
            className="flex-1 px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors flex items-center justify-center"
          >
            Gå till startsidan
          </button>

          {showSupport && severity === 'high' && (
            <a
              href={`mailto:support@bokarent.se?subject=Tekniskt fel&body=Fel uppstod ${retryCount} gånger.%0A%0AError: ${encodeURIComponent(this.state.error?.message || 'Okänt fel')}`}
              className="flex-1 px-4 py-2 bg-orange-600 text-white rounded-lg hover:bg-orange-700 transition-colors flex items-center justify-center text-center"
            >
              <Mail className="w-4 h-4 mr-2" />
              Kontakta support
            </a>
          )}
        </div>
      </div>
    );
  };

  renderSeverityAlert = () => {
    const severity = this.getErrorSeverity();
    const { retryCount } = this.state;

    if (severity === 'low') return null;

    const alertConfig = {
      medium: {
        bg: 'bg-yellow-50',
        border: 'border-yellow-200',
        text: 'text-yellow-700',
        message: 'Felet upprepas. Prova att ladda om sidan.',
      },
      high: {
        bg: 'bg-red-50',
        border: 'border-red-200',
        text: 'text-red-700',
        message: 'Allvarligt fel upptäckt. Vi rekommenderar att du kontaktar support.',
      },
    };

    const config = alertConfig[severity];

    return (
      <div className={`mb-4 p-3 ${config.bg} ${config.border} border rounded-lg`}>
        <p className={`text-sm ${config.text} flex items-center`}>
          <AlertTriangle className="w-4 h-4 mr-2" />
          {config.message} (Försök: {retryCount})
        </p>
      </div>
    );
  };

  renderDebugInfo = () => {
    if (process.env.NODE_ENV !== "development") return null;

    const { error, errorInfo, retryCount } = this.state;

    return (
      <details className="mt-4 text-left">
        <summary className="cursor-pointer text-sm text-gray-500 hover:text-gray-700 flex items-center">
          <Bug className="w-4 h-4 mr-1" />
          Visa utvecklarinformation
        </summary>
        <div className="mt-2 p-3 bg-gray-100 rounded text-xs font-mono overflow-auto max-h-60">
          <div className="space-y-2">
            <div>
              <strong>Error:</strong>
              <pre className="whitespace-pre-wrap mt-1 text-red-600">
                {error?.toString()}
              </pre>
            </div>
            
            <div>
              <strong>Stack Trace:</strong>
              <pre className="whitespace-pre-wrap mt-1 text-gray-600">
                {error?.stack}
              </pre>
            </div>
            
            <div>
              <strong>Component Stack:</strong>
              <pre className="whitespace-pre-wrap mt-1 text-blue-600">
                {errorInfo?.componentStack}
              </pre>
            </div>
            
            <div>
              <strong>Metadata:</strong>
              <pre className="whitespace-pre-wrap mt-1">
                {JSON.stringify({
                  retryCount,
                  timestamp: new Date().toISOString(),
                  userAgent: navigator.userAgent,
                  url: window.location.href,
                }, null, 2)}
              </pre>
            </div>
          </div>
        </div>
      </details>
    );
  };

  render() {
    if (this.state.hasError) {
      const { fallback, title, message } = this.props;
      
      // Custom fallback komponent
      if (fallback) {
        return fallback(this.state.error, this.handleRetry, this.state.retryCount);
      }

      return (
        <div className="min-h-screen flex flex-col items-center justify-center p-4 bg-gray-50">
          <div className="max-w-lg w-full bg-white rounded-lg shadow-lg p-6 text-center">
            {/* Error Icon */}
            <div className="text-red-500 mb-4">
              <AlertTriangle className="w-16 h-16 mx-auto" />
            </div>

            {/* Title */}
            <h2 className="text-xl font-semibold text-gray-800 mb-2">
              {title || "Något gick fel"}
            </h2>

            {/* Message */}
            <p className="text-gray-600 mb-6">
              {message || "Vi ber om ursäkt för besväret. Ett oväntat fel har inträffat."}
            </p>

            {/* Severity Alert */}
            {this.renderSeverityAlert()}

            {/* Error Actions */}
            {this.renderErrorActions()}

            {/* Reporting Status */}
            {this.state.isReporting && (
              <div className="mt-4 p-2 bg-blue-50 border border-blue-200 rounded-lg">
                <p className="text-sm text-blue-700">
                  Rapporterar fel automatiskt...
                </p>
              </div>
            )}

            {/* Debug Information */}
            {this.renderDebugInfo()}
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

// 🔧 Higher-Order Component för att wrappa komponenter med ErrorBoundary
export const withErrorBoundary = (Component, options = {}) => {
  const WrappedComponent = React.forwardRef((props, ref) => {
    return (
      <ErrorBoundary
        title={options.title}
        message={options.message}
        context={options.context}
        level={options.level}
        showSupport={options.showSupport}
        maxRetries={options.maxRetries}
        onError={options.onError}
        isolateError={options.isolateError}
        {...options.errorBoundaryProps}
      >
        <Component {...props} ref={ref} />
      </ErrorBoundary>
    );
  });

  // Bevara komponentnamn för debugging
  WrappedComponent.displayName = `withErrorBoundary(${Component.displayName || Component.name || 'Component'})`;
  
  return WrappedComponent;
};

