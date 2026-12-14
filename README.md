# Vessel CV

Denizcilik mürettebat yönetim sistemi (ofis paneli + Crew Portal). Şu an Faz 1: demo verilerle çalışan iskelet.

## Çalıştırma

```
npm install
npm run dev
```

## Faz 2 — Ofis paneli çekirdeği

- **Giriş:** `/login` — telefon + şifre. Tüm demo hesaplarının şifresi `Demo1234`.
  İlk giriş (geçici şifre) denemesi: Tarık Erdem, şifre `Gecici12` → şifre değiştirme ekranı açılır.
  Giriş ekranındaki "Demo: hızlı giriş" düğmeleri ve üst menüdeki rol değiştirici de çalışmaya devam eder.
- **Kullanıcılar** (`/office/users`, yalnızca Admin): hesap açma (havuzdaki ya da yeni personel), geçici şifre, şifre sıfırlama, hesabı pasif yapma.
- **Personel profili** (`/office/crew/[id]`): Kişisel, Adres, Banka/Allotment, Deniz Hizmeti, Belgeler, Kontratlar sekmeleri.
- **Kontratlar** (`/office/contracts`): gemiye atama + kontrat, imzalı kontrat yükleme, "Gemiye katıldı" (sign-on).
- **Uçak Bileti & Masraf** (`/office/travel`), **ISM Evrakları** (`/office/ism`), dashboard grafikleri (Recharts).
