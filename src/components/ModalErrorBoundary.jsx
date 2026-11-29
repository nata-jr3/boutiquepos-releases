import React from 'react';
import { AlertCircle, X } from 'lucide-react';

export default class ModalErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    console.error('ModalErrorBoundary caught an error:', error, errorInfo);
  }

  handleClose = () => {
    this.setState({ hasError: false, error: null });
    if (this.props.onClose) {
      this.props.onClose();
    }
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in">
          <div className="bg-white rounded-2xl max-w-sm w-full p-5 text-center shadow-float border border-stone-200">
            <div className="w-12 h-12 rounded-xl bg-amber-50 text-amber-600 mx-auto flex items-center justify-center mb-3">
              <AlertCircle className="w-6 h-6" />
            </div>
            <h3 className="font-extrabold text-stone-900 text-sm mb-1">
              {this.props.title || 'Component Recovered'}
            </h3>
            <p className="text-xs text-stone-500 mb-4">
              {this.state.error?.message || 'A temporary display issue occurred with this dialog.'}
            </p>
            <button
              onClick={this.handleClose}
              className="w-full py-2.5 px-4 rounded-xl bg-boutique-600 hover:bg-boutique-700 text-white font-bold text-xs active-press transition"
            >
              Close Dialog & Return to POS
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
