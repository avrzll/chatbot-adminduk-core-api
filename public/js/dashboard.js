const API_STATS = "/api/dashboard/stats";
const API_CHARTS = "/api/dashboard/charts";

async function fetchStats() {
  try {
    const res = await fetch(API_STATS);
    const json = await res.json();
    if (!json.status) throw new Error(json.message);

    const stats = json.data;
    document.getElementById("statTotalServices").textContent = stats.totalServices;
    document.getElementById("statActiveServices").textContent = stats.activeServices;
    document.getElementById("statTotalUsers").textContent = stats.totalUsers;
    document.getElementById("statChatsToday").textContent = stats.chatsToday;
  } catch (err) {
    console.error("Gagal memuat stats:", err);
  }
}

async function renderCharts() {
  try {
    const res = await fetch(API_CHARTS);
    const json = await res.json();
    if (!json.status) throw new Error(json.message);

    const { trends, intents } = json.data;

    // 1. Line Chart (Chat Volume Trend)
    const trendCtx = document.getElementById("chatTrendChart").getContext("2d");
    
    // Add emerald gradient
    const trendGradient = trendCtx.createLinearGradient(0, 0, 0, 300);
    trendGradient.addColorStop(0, "rgba(34, 125, 83, 0.35)");
    trendGradient.addColorStop(0.8, "rgba(95, 189, 146, 0.05)");
    trendGradient.addColorStop(1, "rgba(34, 125, 83, 0.0)");

    new Chart(trendCtx, {
      type: "line",
      data: {
        labels: trends.map((t) => formatDate(t.date)),
        datasets: [
          {
            label: "Jumlah Chat",
            data: trends.map((t) => t.count),
            borderColor: "#227D53",
            borderWidth: 3,
            backgroundColor: trendGradient,
            fill: true,
            tension: 0.38,
            pointBackgroundColor: "#13452D",
            pointBorderColor: "#5FBD92",
            pointBorderWidth: 2,
            pointRadius: 5,
            pointHoverRadius: 8,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          tooltip: {
            backgroundColor: "#13452D",
            padding: 12,
            titleFont: { family: "Plus Jakarta Sans", size: 13, weight: "bold" },
            bodyFont: { family: "Plus Jakarta Sans", size: 12 },
            cornerRadius: 12,
            boxPadding: 6,
            borderColor: "rgba(95, 189, 146, 0.3)",
            borderWidth: 1,
          },
        },
        scales: {
          x: {
            grid: { display: false },
            ticks: { color: "#64748b", font: { family: "Plus Jakarta Sans", size: 11, weight: "500" } },
          },
          y: {
            grid: { color: "#f1f5f9", drawBorder: false },
            ticks: {
              color: "#64748b",
              font: { family: "Plus Jakarta Sans", size: 11, weight: "500" },
              stepSize: 1,
              precision: 0,
            },
            min: 0,
          },
        },
      },
    });

    // 2. Horizontal Bar Chart (Intent Popularity)
    const intentCtx = document.getElementById("intentPopularityChart").getContext("2d");
    new Chart(intentCtx, {
      type: "bar",
      data: {
        labels: intents.map((i) => i.name.length > 25 ? i.name.slice(0, 25) + "..." : i.name),
        datasets: [
          {
            label: "Total Permintaan",
            data: intents.map((i) => i.count),
            backgroundColor: "#5FBD92",
            hoverBackgroundColor: "#227D53",
            borderRadius: 8,
            borderSkipped: false,
            barThickness: 18,
          },
        ],
      },
      options: {
        indexAxis: "y",
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          tooltip: {
            backgroundColor: "#13452D",
            padding: 12,
            titleFont: { family: "Plus Jakarta Sans", size: 13, weight: "bold" },
            bodyFont: { family: "Plus Jakarta Sans", size: 12 },
            cornerRadius: 12,
            borderColor: "rgba(95, 189, 146, 0.3)",
            borderWidth: 1,
          },
        },
        scales: {
          x: {
            grid: { color: "#f1f5f9", drawBorder: false },
            ticks: {
              color: "#64748b",
              font: { family: "Plus Jakarta Sans", size: 11, weight: "500" },
              stepSize: 1,
              precision: 0,
            },
            min: 0,
          },
          y: {
            grid: { display: false },
            ticks: { color: "#1e293b", font: { family: "Plus Jakarta Sans", size: 11, weight: "600" } },
          },
        },
      },
    });
  } catch (err) {
    console.error("Gagal menggambar grafik:", err);
  }
}

// Utility: Format Date string to ID format (e.g. "27 Agt")
function formatDate(dateString) {
  const date = new Date(dateString);
  const options = { day: "numeric", month: "short" };
  return date.toLocaleDateString("id-ID", options);
}

document.addEventListener("DOMContentLoaded", () => {
  fetchStats();
  renderCharts();
});
