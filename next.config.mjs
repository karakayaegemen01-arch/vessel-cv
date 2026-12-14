/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // StackBlitz WebContainers: native görüntü optimizasyonu (sharp) kullanılmaz
  images: { unoptimized: true },
};

export default nextConfig;
