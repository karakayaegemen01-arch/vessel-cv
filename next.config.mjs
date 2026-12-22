/** @type {import('next').NextConfig} */
const nextConfig = {
  // Geliştirme modunda her ekranın iki kez yüklenmesini önler (StackBlitz'te daha hızlı)
  reactStrictMode: false,
  // StackBlitz WebContainers: native görüntü optimizasyonu (sharp) kullanılmaz
  images: { unoptimized: true },
};

export default nextConfig;
