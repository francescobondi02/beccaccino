import { useState } from "react";
import { Navigate, useNavigate, useSearchParams } from "react-router-dom";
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
  if (user && hasPlayIntent) return <Navigate to={lobbyPath} replace />;

  // The page shows at once; a sleeping backend only delays the sign-in state.
  return (
    <>
      <Header onAuthenticate={() => setShowAuthDialog(true)} />
      <AuthDialog
        open={showAuthDialog && !loading}
        onOpenChange={setShowAuthDialog}
        onAuthenticated={() => navigate(lobbyPath, { replace: hasPlayIntent })}
      />
      <ArcadeLobby onPlay={() => user || loading ? navigate(lobbyPath) : setShowAuthDialog(true)} />
    </>
  );
}
