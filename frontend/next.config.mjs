/** @type {import('next').NextConfig} */
const backend = process.env.BACKEND_URL || "http://localhost:8000";

const nextConfig = {
  // O navegador fala só com o Next (mesma origem); /api/* é repassado ao Django.
  // Assim o cookie de sessão e o CSRF do Django funcionam sem CORS.
  async rewrites() {
    return [{ source: "/api/:path*", destination: `${backend}/api/:path*` }];
  },
};

export default nextConfig;
