import {
  ArcElement,
  BarElement,
  CategoryScale,
  Chart as ChartJS,
  Legend,
  LinearScale,
  Tooltip,
} from 'chart.js'
import { Bar, Doughnut } from 'react-chartjs-2'

ChartJS.register(CategoryScale, LinearScale, BarElement, ArcElement, Tooltip, Legend)

const CATEGORY_COLORS = {
  cooked: '#22714A',
  bakery: '#E8821E',
  packaged: '#D9B23C',
  dairy: '#7A9E7E',
  raw: '#B8573F',
}

const FALLBACK_COLORS = ['#22714A', '#E8821E', '#D9B23C', '#7A9E7E', '#B8573F']

/** "Meals rescued — last 7 days" — matches the mockup's plain CSS bars. */
export function MealsBarChart({ labels, values }) {
  return (
    <div className="h-[160px] border-b-2 border-line">
      <Bar
        data={{
          labels,
          datasets: [
            {
              data: values,
              backgroundColor: (context) => {
                const { chart } = context
                const { ctx, chartArea } = chart
                if (!chartArea) return '#22714A'
                const gradient = ctx.createLinearGradient(
                  0,
                  chartArea.bottom,
                  0,
                  chartArea.top,
                )
                gradient.addColorStop(0, '#22714A')
                gradient.addColorStop(1, '#123F2B')
                return gradient
              },
              hoverBackgroundColor: '#123F2B',
              borderRadius: 7,
              maxBarThickness: 40,
            },
          ],
        }}
        options={{
          responsive: true,
          maintainAspectRatio: false,
          layout: { padding: { top: 8 } },
          plugins: {
            legend: { display: false },
            tooltip: {
              callbacks: { label: (ctx) => ` ${ctx.parsed.y} meals` },
              backgroundColor: '#141410',
              padding: 10,
              cornerRadius: 8,
            },
          },
          scales: {
            x: {
              grid: { display: false },
              border: { display: false },
              ticks: { color: '#77725F', font: { size: 10.5, weight: 600 } },
            },
            y: {
              beginAtZero: true,
              display: false,
            },
          },
        }}
      />
    </div>
  )
}

/** "By category" doughnut with a total in the hole. */
export function CategoryDoughnut({ rows, total }) {
  const colors = rows.map(
    (row, i) => CATEGORY_COLORS[row._id] || FALLBACK_COLORS[i % FALLBACK_COLORS.length],
  )

  return (
    <div className="relative mx-auto h-[140px] w-[140px] shrink-0">
      <Doughnut
        data={{
          labels: rows.map((row) => row._id),
          datasets: [
            {
              data: rows.map((row) => row.meals),
              backgroundColor: colors,
              borderWidth: 0,
              hoverOffset: 4,
            },
          ],
        }}
        options={{
          responsive: true,
          maintainAspectRatio: false,
          cutout: '58%',
          plugins: {
            legend: { display: false },
            tooltip: {
              callbacks: { label: (ctx) => ` ${ctx.label}: ${ctx.parsed} meals` },
              backgroundColor: '#141410',
              padding: 10,
              cornerRadius: 8,
            },
          },
        }}
      />
      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
        <b className="font-display text-[21px] text-forest">{total}</b>
        <span className="text-[8.5px] font-extrabold tracking-[0.1em] text-muted uppercase">
          Meals
        </span>
      </div>
    </div>
  )
}

export function DonorPortionsBarChart({ rows }) {
  const topRows = rows.slice(0, 5)

  return (
    <div className="h-[200px]">
      <Bar
        data={{
          labels: topRows.map((row) => row.donor.orgName || row.donor.name),
          datasets: [
            {
              data: topRows.map((row) => row.portions),
              backgroundColor: '#E8821E',
              hoverBackgroundColor: '#D97016',
              borderRadius: 6,
              maxBarThickness: 26,
            },
          ],
        }}
        options={{
          indexAxis: 'y',
          responsive: true,
          maintainAspectRatio: false,
          layout: { padding: { right: 8 } },
          plugins: {
            legend: { display: false },
            tooltip: {
              callbacks: { label: (ctx) => ` ${ctx.parsed.x} portions` },
              backgroundColor: '#141410',
              padding: 10,
              cornerRadius: 8,
            },
          },
          scales: {
            x: {
              beginAtZero: true,
              grid: { color: '#efe9d8' },
              border: { display: false },
              ticks: { color: '#77725F', font: { size: 10 } },
            },
            y: {
              grid: { display: false },
              border: { display: false },
              ticks: {
                color: '#57534A',
                font: { size: 10.5, weight: 600 },
                autoSkip: false,
              },
            },
          },
        }}
      />
    </div>
  )
}

export function DonorPortionsDoughnut({ rows }) {
  const topRows = rows.slice(0, 5)
  const total = topRows.reduce((sum, row) => sum + row.portions, 0)

  return (
    <div className="flex flex-wrap items-center justify-center gap-5">
      <div className="relative h-[150px] w-[150px] shrink-0">
        <Doughnut
          data={{
            labels: topRows.map((row) => row.donor.orgName || row.donor.name),
            datasets: [
              {
                data: topRows.map((row) => row.portions),
                backgroundColor: topRows.map(
                  (_, index) => FALLBACK_COLORS[index % FALLBACK_COLORS.length],
                ),
                borderWidth: 0,
                hoverOffset: 4,
              },
            ],
          }}
          options={{
            responsive: true,
            maintainAspectRatio: false,
            cutout: '66%',
            plugins: {
              legend: { display: false },
              tooltip: {
                callbacks: {
                  label: (ctx) => ` ${ctx.label}: ${ctx.parsed.toLocaleString()} portions`,
                },
                backgroundColor: '#141410',
                padding: 10,
                cornerRadius: 8,
              },
            },
          }}
        />
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <b className="font-display text-[20px] text-forest">
            {total.toLocaleString()}
          </b>
          <span className="text-[8.5px] font-extrabold tracking-[0.1em] text-muted uppercase">
            Top 5 portions
          </span>
        </div>
      </div>
      <div className="flex min-w-[145px] flex-1 flex-col gap-2 text-[11.5px]">
        {topRows.map((row, index) => (
          <div className="flex min-w-0 items-center gap-2" key={row.donor._id}>
            <i
              className="h-3 w-3 shrink-0 rounded-[3px]"
              style={{
                background: FALLBACK_COLORS[index % FALLBACK_COLORS.length],
              }}
            />
            <span className="min-w-0 flex-1 truncate">
              {row.donor.orgName || row.donor.name}
            </span>
            <b className="shrink-0 text-ink">
              {Math.round((row.portions / total) * 100)}%
            </b>
          </div>
        ))}
      </div>
    </div>
  )
}

export { CATEGORY_COLORS }
