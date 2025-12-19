
import React, { Component, ErrorInfo, ReactNode } from "react";
import { AlertTriangle, RefreshCw, Trash2 } from "lucide-react";

interface Props {
    children: ReactNode;
    fallback?: ReactNode;
}

interface State {
    hasError: boolean;
    error: Error | null;
}

export class ErrorBoundary extends Component<Props, State> {
    public state: State = {
        hasError: false,
        error: null,
    };

    public static getDerivedStateFromError(error: Error): State {
        return { hasError: true, error };
    }

    public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
        console.error("Uncaught error:", error, errorInfo);
    }

    private handleReset = () => {
        console.log("♻️ Auto-Recovery: Clearing Local Storage...");
        localStorage.clear();
        window.location.reload();
    };

    public render() {
        if (this.state.hasError) {
            if (this.props.fallback) {
                return this.props.fallback;
            }

            return (
                <div className="min-h-screen bg-gray-50 flex items-center justify-center p-4">
                    <div className="bg-white rounded-lg shadow-xl max-w-md w-full p-6 text-center border-t-4 border-red-500">
                        <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-4">
                            <AlertTriangle className="h-8 w-8 text-red-600" />
                        </div>

                        <h1 className="text-xl font-bold text-gray-900 mb-2">
                            Oups ! Une erreur est survenue.
                        </h1>

                        <p className="text-gray-600 mb-6 text-sm">
                            L'application a rencontré un blocage inattendu. Cela arrive parfois quand les données locales sont corrompues.
                        </p>

                        <div className="bg-gray-100 p-3 rounded text-left mb-6 text-xs font-mono text-gray-700 overflow-auto max-h-32">
                            {this.state.error && this.state.error.toString()}
                        </div>

                        <div className="space-y-3">
                            <button
                                onClick={() => window.location.reload()}
                                className="w-full flex items-center justify-center px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-colors"
                            >
                                <RefreshCw className="h-4 w-4 mr-2" />
                                Réessayer
                            </button>

                            <button
                                onClick={this.handleReset}
                                className="w-full flex items-center justify-center px-4 py-2 bg-white border border-red-200 text-red-600 rounded-md hover:bg-red-50 transition-colors"
                            >
                                <Trash2 className="h-4 w-4 mr-2" />
                                Réinitialiser l'application (Débloquer)
                            </button>
                        </div>

                        <p className="text-xs text-gray-400 mt-4">
                            La réinitialisation efface le cache local mais conserve vos données sur le serveur.
                        </p>
                    </div>
                </div>
            );
        }

        return this.props.children;
    }
}
