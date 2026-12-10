"""
Lifshitz-Slyozov-Wagner (LSW) Teorisi Simülasyonu
Ostwald Olgunlaşması - Parçacık Boyut Dağılımının Zamanla Evrimi

Temel Denklemler:
- Ortalama yarıçap: <r>³ - <r₀>³ = K*t
- LSW dağılımı: f(u) belirli bir asimptotik forma yakınsar
"""

import numpy as np
import matplotlib.pyplot as plt
from scipy.integrate import odeint

# --- LSW Teorisi Sabitleri ve Fonksiyonları ---

def lsw_distribution(u):
    """
    LSW asimptotik boyut dağılımı
    u = r / <r> (normalize edilmiş yarıçap)
    Sadece u < 1.5 için tanımlı
    """
    result = np.zeros_like(u)
    mask = (u > 0) & (u < 1.5)
    u_valid = u[mask]

    numerator = (3**4) * np.exp(1) * u_valid**2
    denominator = (2**(5/3)) * ((u_valid + 3)**(7/3)) * ((1.5 - u_valid)**(11/3))

    result[mask] = numerator / denominator
    return result


def mean_radius_evolution(r0, K, t):
    """
    Ortalama yarıçap zamanla nasıl değişir
    <r>³ = <r₀>³ + K*t
    """
    return (r0**3 + K * t)**(1/3)


def particle_growth_rate(r, r_mean, D, gamma, Vm, R, T, C_inf):
    """
    Tek bir parçacığın büyüme hızı (Gibbs-Thomson etkisi ile)
    dr/dt = (D * Vm * C_inf / r) * (1/r_mean - 1/r) * (2*gamma*Vm / R*T)
    """
    if r <= 0 or r_mean <= 0:
        return 0

    capillary_length = 2 * gamma * Vm / (R * T)
    rate = (D * Vm * C_inf / r) * (capillary_length / r_mean - capillary_length / r)
    return rate


class LSWSimulation:
    """LSW simülasyonu için ana sınıf"""

    def __init__(self, n_particles=1000, r_mean_initial=1.0, sigma=0.3):
        """
        Parametreler:
        - n_particles: Parçacık sayısı
        - r_mean_initial: Başlangıç ortalama yarıçapı (nm)
        - sigma: Başlangıç dağılımının standart sapması
        """
        self.n_particles = n_particles
        self.r_mean_initial = r_mean_initial

        # Başlangıç dağılımı (log-normal)
        self.radii = np.random.lognormal(
            mean=np.log(r_mean_initial),
            sigma=sigma,
            size=n_particles
        )
        self.radii = self.radii[self.radii > 0]  # Pozitif yarıçaplar

        # Fiziksel parametreler (normalize edilmiş birimler)
        self.D = 1e-18          # Difüzyon katsayısı (m²/s)
        self.gamma = 0.5        # Yüzey enerjisi (J/m²)
        self.Vm = 1e-5          # Molar hacim (m³/mol)
        self.R = 8.314          # Gaz sabiti (J/mol·K)
        self.T = 800            # Sıcaklık (K)
        self.C_inf = 0.01       # Denge konsantrasyonu

        # Coarsening sabiti
        self.K = (8 * self.D * self.gamma * self.Vm * self.C_inf) / (9 * self.R * self.T)

        self.history = {'time': [0], 'r_mean': [np.mean(self.radii)],
                       'r_std': [np.std(self.radii)], 'n_particles': [len(self.radii)]}

    def step(self, dt):
        """Bir zaman adımı simüle et"""
        r_mean = np.mean(self.radii)

        # Her parçacık için büyüme hızını hesapla
        growth_rates = np.array([
            particle_growth_rate(r, r_mean, self.D, self.gamma,
                               self.Vm, self.R, self.T, self.C_inf)
            for r in self.radii
        ])

        # Yarıçapları güncelle
        self.radii = self.radii + growth_rates * dt

        # Çözünen parçacıkları kaldır (r <= 0)
        self.radii = self.radii[self.radii > 0.01 * r_mean]

        return self.radii

    def run(self, total_time, n_steps=100):
        """Simülasyonu çalıştır"""
        dt = total_time / n_steps

        for i in range(n_steps):
            self.step(dt)

            if len(self.radii) < 2:
                print("Çok az parçacık kaldı, simülasyon durduruluyor.")
                break

            current_time = (i + 1) * dt
            self.history['time'].append(current_time)
            self.history['r_mean'].append(np.mean(self.radii))
            self.history['r_std'].append(np.std(self.radii))
            self.history['n_particles'].append(len(self.radii))

        return self.history

    def plot_results(self):
        """Sonuçları görselleştir"""
        fig, axes = plt.subplots(2, 2, figsize=(12, 10))

        # 1. Ortalama yarıçap vs zaman
        ax1 = axes[0, 0]
        times = np.array(self.history['time'])
        r_means = np.array(self.history['r_mean'])
        ax1.plot(times, r_means, 'b-', linewidth=2, label='Simülasyon')

        # Teorik LSW tahmini
        r_theoretical = mean_radius_evolution(self.r_mean_initial, self.K * 1e20, times)
        ax1.plot(times, r_theoretical, 'r--', linewidth=2, label='LSW Teorisi')

        ax1.set_xlabel('Zaman (keyfi birim)', fontsize=12)
        ax1.set_ylabel('Ortalama Yarıçap <r>', fontsize=12)
        ax1.set_title('Ortalama Yarıçap Evrimi', fontsize=14)
        ax1.legend()
        ax1.grid(True, alpha=0.3)

        # 2. <r>³ vs zaman (doğrusal olmalı)
        ax2 = axes[0, 1]
        ax2.plot(times, r_means**3, 'b-', linewidth=2)
        ax2.set_xlabel('Zaman (keyfi birim)', fontsize=12)
        ax2.set_ylabel('<r>³', fontsize=12)
        ax2.set_title('<r>³ vs Zaman (LSW: Doğrusal Olmalı)', fontsize=14)
        ax2.grid(True, alpha=0.3)

        # 3. Parçacık sayısı vs zaman
        ax3 = axes[1, 0]
        ax3.plot(times, self.history['n_particles'], 'g-', linewidth=2)
        ax3.set_xlabel('Zaman (keyfi birim)', fontsize=12)
        ax3.set_ylabel('Parçacık Sayısı', fontsize=12)
        ax3.set_title('Parçacık Sayısının Azalması', fontsize=14)
        ax3.grid(True, alpha=0.3)

        # 4. Son boyut dağılımı vs LSW teorisi
        ax4 = axes[1, 1]
        r_mean_final = np.mean(self.radii)
        u_sim = self.radii / r_mean_final

        ax4.hist(u_sim, bins=30, density=True, alpha=0.7,
                label='Simülasyon', color='blue', edgecolor='black')

        # Teorik LSW dağılımı
        u_theory = np.linspace(0.01, 1.49, 200)
        f_theory = lsw_distribution(u_theory)
        ax4.plot(u_theory, f_theory, 'r-', linewidth=2, label='LSW Teorisi')

        ax4.set_xlabel('u = r/<r> (Normalize Yarıçap)', fontsize=12)
        ax4.set_ylabel('f(u) (Olasılık Yoğunluğu)', fontsize=12)
        ax4.set_title('Boyut Dağılımı', fontsize=14)
        ax4.legend()
        ax4.grid(True, alpha=0.3)
        ax4.set_xlim(0, 2)

        plt.tight_layout()
        plt.savefig('lsw_simulation_results.png', dpi=150, bbox_inches='tight')
        plt.show()

        return fig


def plot_lsw_theory():
    """LSW teorisinin temel özelliklerini göster"""
    fig, axes = plt.subplots(1, 2, figsize=(12, 5))

    # 1. LSW dağılımı
    ax1 = axes[0]
    u = np.linspace(0.01, 1.49, 500)
    f = lsw_distribution(u)
    ax1.plot(u, f, 'b-', linewidth=2)
    ax1.fill_between(u, f, alpha=0.3)
    ax1.axvline(x=1.0, color='r', linestyle='--', label='u = 1 (ortalama)')
    ax1.axvline(x=1.5, color='g', linestyle='--', label='u = 1.5 (maksimum)')
    ax1.set_xlabel('u = r/<r>', fontsize=12)
    ax1.set_ylabel('f(u)', fontsize=12)
    ax1.set_title('LSW Asimptotik Boyut Dağılımı', fontsize=14)
    ax1.legend()
    ax1.grid(True, alpha=0.3)

    # 2. <r>³ vs zaman
    ax2 = axes[1]
    t = np.linspace(0, 100, 100)
    r0_values = [0.5, 1.0, 2.0]
    K = 0.01

    for r0 in r0_values:
        r = mean_radius_evolution(r0, K, t)
        ax2.plot(t, r, linewidth=2, label=f'r₀ = {r0}')

    ax2.set_xlabel('Zaman', fontsize=12)
    ax2.set_ylabel('<r>', fontsize=12)
    ax2.set_title('Ortalama Yarıçap Evrimi: <r>³ - r₀³ = Kt', fontsize=14)
    ax2.legend()
    ax2.grid(True, alpha=0.3)

    plt.tight_layout()
    plt.savefig('lsw_theory.png', dpi=150, bbox_inches='tight')
    plt.show()

    return fig


# --- Ana Program ---
if __name__ == "__main__":
    print("=" * 60)
    print("Lifshitz-Slyozov-Wagner (LSW) Teorisi Simülasyonu")
    print("Ostwald Olgunlaşması")
    print("=" * 60)

    # Önce teoriyi göster
    print("\n1. LSW Teorisi Grafikleri...")
    plot_lsw_theory()

    # Simülasyonu çalıştır
    print("\n2. Parçacık simülasyonu başlatılıyor...")
    print("   - Parçacık sayısı: 2000")
    print("   - Başlangıç ortalama yarıçap: 1.0 nm")

    sim = LSWSimulation(n_particles=2000, r_mean_initial=1.0, sigma=0.4)

    print(f"   - Başlangıç parçacık sayısı: {len(sim.radii)}")
    print(f"   - Başlangıç ortalama yarıçap: {np.mean(sim.radii):.3f}")

    # Simülasyonu çalıştır
    print("\n3. Simülasyon çalışıyor...")
    history = sim.run(total_time=1e6, n_steps=200)

    print(f"\n4. Sonuçlar:")
    print(f"   - Son parçacık sayısı: {len(sim.radii)}")
    print(f"   - Son ortalama yarıçap: {np.mean(sim.radii):.3f}")
    print(f"   - Yarıçap artışı: {np.mean(sim.radii)/sim.r_mean_initial:.2f}x")

    # Sonuçları çiz
    print("\n5. Grafikler oluşturuluyor...")
    sim.plot_results()

    print("\n✓ Simülasyon tamamlandı!")
    print("  Grafikler 'lsw_simulation_results.png' ve 'lsw_theory.png' olarak kaydedildi.")
