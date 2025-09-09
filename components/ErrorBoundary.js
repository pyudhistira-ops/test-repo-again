import React from 'react';
import styles from './ErrorBoundary.module.css';

class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = {
      hasError: false,
      error: null,
      errorInfo: null,
      errorCount: 0,
      lastErrorTime: null
    };
  }

  static getDerivedStateFromError(error) {
    return {
      hasError: true,
      lastErrorTime: new Date().toISOString()
    };
  }

  componentDidCatch(error, errorInfo) {
    const errorId = `error_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    
    const errorDetails = {
      id: errorId,
      message: error.toString(),
      stack: error.stack,
      componentStack: errorInfo.componentStack,
      timestamp: new Date().toISOString(),
      userAgent: typeof window !== 'undefined' ? window.navigator.userAgent : 'SSR',
      url: typeof window !== 'undefined' ? window.location.href : 'SSR',
      errorBoundary: this.props.name || 'Unknown'
    };

    console.error('Error caught by ErrorBoundary:', errorDetails);

    if (typeof window !== 'undefined' && window.localStorage) {
      const errors = JSON.parse(localStorage.getItem('errorLog') || '[]');
      errors.push(errorDetails);
      if (errors.length > 50) {
        errors.shift();
      }
      localStorage.setItem('errorLog', JSON.stringify(errors));
    }

    if (this.props.onError) {
      this.props.onError(errorDetails);
    }

    this.setState(prevState => ({
      error,
      errorInfo,
      errorCount: prevState.errorCount + 1
    }));

    if (this.props.reportToService) {
      this.reportErrorToService(errorDetails);
    }
  }

  reportErrorToService = async (errorDetails) => {
    try {
      await fetch('/api/errors', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(errorDetails)
      });
    } catch (err) {
      console.error('Failed to report error to service:', err);
    }
  };

  handleReset = () => {
    this.setState({
      hasError: false,
      error: null,
      errorInfo: null
    });

    if (this.props.onReset) {
      this.props.onReset();
    }
  };

  handleReload = () => {
    if (typeof window !== 'undefined') {
      window.location.reload();
    }
  };

  render() {
    if (this.state.hasError) {
      if (this.props.fallback) {
        return this.props.fallback(
          this.state.error,
          this.state.errorInfo,
          this.handleReset
        );
      }

      const isDevelopment = process.env.NODE_ENV === 'development';

      return (
        <div className={styles.errorBoundary}>
          <div className={styles.errorContainer}>
            <div className={styles.errorIcon}>
              <svg width="64" height="64" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                <path d="M12 9V13M12 17H12.01M21 12C21 16.9706 16.9706 21 12 21C7.02944 21 3 16.9706 3 12C3 7.02944 7.02944 3 12 3C16.9706 3 21 7.02944 21 12Z" 
                      stroke="currentColor" 
                      strokeWidth="2" 
                      strokeLinecap="round" 
                      strokeLinejoin="round"/>
              </svg>
            </div>
            
            <h1 className={styles.errorTitle}>
              {this.props.title || 'Oops! Something went wrong'}
            </h1>
            
            <p className={styles.errorMessage}>
              {this.props.message || 'We encountered an unexpected error. Please try again or contact support if the problem persists.'}
            </p>

            {this.state.errorCount > 2 && (
              <div className={styles.errorWarning}>
                <p>Multiple errors detected ({this.state.errorCount} total)</p>
                <p>The application may be experiencing issues.</p>
              </div>
            )}

            <div className={styles.errorActions}>
              <button 
                onClick={this.handleReset}
                className={styles.primaryButton}
              >
                Try Again
              </button>
              
              <button 
                onClick={this.handleReload}
                className={styles.secondaryButton}
              >
                Reload Page
              </button>
              
              {this.props.showHomeButton !== false && (
                <button 
                  onClick={() => window.location.href = '/'}
                  className={styles.secondaryButton}
                >
                  Go Home
                </button>
              )}
            </div>

            {isDevelopment && this.state.error && (
              <details className={styles.errorDetails}>
                <summary>Error Details (Development Only)</summary>
                
                <div className={styles.errorSection}>
                  <h3>Error Message:</h3>
                  <pre>{this.state.error.toString()}</pre>
                </div>
                
                {this.state.error.stack && (
                  <div className={styles.errorSection}>
                    <h3>Stack Trace:</h3>
                    <pre>{this.state.error.stack}</pre>
                  </div>
                )}
                
                {this.state.errorInfo && this.state.errorInfo.componentStack && (
                  <div className={styles.errorSection}>
                    <h3>Component Stack:</h3>
                    <pre>{this.state.errorInfo.componentStack}</pre>
                  </div>
                )}
                
                <div className={styles.errorSection}>
                  <h3>Error Time:</h3>
                  <p>{this.state.lastErrorTime}</p>
                </div>
              </details>
            )}

            {this.props.showReportButton && (
              <button 
                onClick={() => this.reportErrorToService({
                  error: this.state.error?.toString(),
                  userReport: true,
                  timestamp: new Date().toISOString()
                })}
                className={styles.reportButton}
              >
                Report This Error
              </button>
            )}
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

export default ErrorBoundary;

export function withErrorBoundary(Component, errorBoundaryProps) {
  const WrappedComponent = (props) => (
    <ErrorBoundary {...errorBoundaryProps}>
      <Component {...props} />
    </ErrorBoundary>
  );

  WrappedComponent.displayName = `withErrorBoundary(${Component.displayName || Component.name || 'Component'})`;
  
  return WrappedComponent;
}