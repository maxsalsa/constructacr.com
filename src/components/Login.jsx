import React from 'react';
import { supabase } from '../supabaseClient'; // Ajusta la ruta a tu cliente si es necesario

export default function Login() {
  const handleGoogleLogin = async () => {
    await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: 'https://www.constructacr.com'
      }
    });
  };

  return (
    <button onClick={handleGoogleLogin}>
      Iniciar sesión con Google
    </button>
  );
}
