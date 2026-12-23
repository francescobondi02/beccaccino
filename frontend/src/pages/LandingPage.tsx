import { useState } from "react";
import { Navigate, useNavigate, useSearchParams } from "react-router-dom";
import { Loader2 } from "lucide-react";
import AuthDialog from "@/components/AuthDialog";
import AuthErrorState from "@/components/AuthErrorState";
import Header from "@/components/Header";
import ArcadeLobby from "@/components/lobby/ArcadeLobby";
import { useAuth } from "@/hooks/useAuth";

export default function LandingPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { user, loading, error, retry } = useAuth();
  const hasPlayIntent = searchParams.has("play") || searchParams.has("join");
  const [showAuthDialog, setShowAuthDialog] = useState(hasPlayIntent);
  const joinCode = searchParams.get("join");
  const lobbyPath = joinCode ? `/lobby?join=${encodeURIComponent(joinCode)}` : "/lobby";

  if (error) return <AuthErrorState onRetry={retry} />;
  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center" role="status" aria-label="Verifica sessione">
        <Loader2 className="h-10 w-10 animate-spin text-primary" />
      </div>
    );
  }
  if (user && hasPlayIntent) return <Navigate to={lobbyPath} replace />;

  return (
    <>
      <Header onAuthenticate={() => setShowAuthDialog(true)} />
      <AuthDialog
        open={showAuthDialog}
        onOpenChange={setShowAuthDialog}
        onAuthenticated={() => navigate(lobbyPath, { replace: hasPlayIntent })}
      />
      <ArcadeLobby onPlay={() => user ? navigate(lobbyPath) : setShowAuthDialog(true)} />
    </>
  );
}
