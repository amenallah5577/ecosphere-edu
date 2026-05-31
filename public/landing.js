const engineStatus = document.getElementById("engineStatus");
const engineDot = document.getElementById("engineDot");

async function checkEngine() {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5000);

  try {
    const response = await fetch("/api/health", { signal: controller.signal });
    if (!response.ok) throw new Error("Health check failed");
    engineStatus.textContent = "Research engine available";
    engineDot.classList.add("ready");
  } catch {
    engineStatus.textContent = "Research engine wakes quietly when you open the workspace";
    engineDot.classList.add("warming");
  } finally {
    clearTimeout(timeout);
  }
}

checkEngine();
