const metricsDiv = document.getElementById('metrics');
const filterContainer = document.getElementById('filter-container');
const resourceChartCanvas = document.getElementById('resourceChart').getContext('2d');
const drilldownChartCanvas = document.getElementById('drilldownChart').getContext('2d');
const drilldownTableContainer = document.getElementById('drilldown-table-container');
const mainChartContainer = document.getElementById('main-chart-container');
const drilldownChartContainer = document.getElementById('drilldown-chart-container');
const backButton = document.getElementById('back-button');

let resourceChart;
let drilldownChart;
let allResources = [];
let filteredResources = [];

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === 'performanceData') {
    const data = request.data;
    metricsDiv.textContent = `Page Load Time: ${data.loadTime.toFixed(2)}ms`;

    allResources = data.resources
      .map(r => {
        r.type = getResourceType(r);
        return r;
      })
      .filter(r => r.startTime < 30000)
      .filter(r => ['html', 'js', 'css'].includes(r.type))
      .sort((a, b) => a.startTime - b.startTime);

    setupFilters();
    updateChart();
  }
});

function getResourceType(resource) {
  if (resource.initiatorType === 'navigation') {
    return 'html';
  }
  const extension = resource.name.split('.').pop().split('?')[0];
  switch (extension) {
    case 'js':
      return 'js';
    case 'css':
      return 'css';
    case 'html':
      return 'html';
    default:
      return 'other';
  }
}

function setupFilters() {
  filterContainer.innerHTML = '';
  const resourceTypes = ['html', 'js', 'css'];

  resourceTypes.forEach(type => {
    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.id = type;
    checkbox.value = type;
    checkbox.checked = (type !== 'css');
    checkbox.addEventListener('change', updateChart);

    const label = document.createElement('label');
    label.htmlFor = type;
    label.textContent = type.toUpperCase();

    filterContainer.appendChild(checkbox);
    filterContainer.appendChild(label);
  });
}

function updateChart() {
  const selectedTypes = Array.from(filterContainer.querySelectorAll('input:checked')).map(cb => cb.value);
  filteredResources = allResources.filter(r => selectedTypes.includes(r.type));

  const resourceNames = filteredResources.map(r => trimResourceName(r.name.split('/').pop()));

  const backgroundColors = filteredResources.map(r => {
    switch (r.type) {
      case 'html':
        return 'rgba(75, 192, 192, 0.6)'; // Green
      case 'js':
        return 'rgba(255, 206, 86, 0.6)';  // Yellow
      case 'css':
        return 'rgba(54, 162, 235, 0.6)';  // Blue
      default:
        return 'rgba(150, 150, 150, 0.6)';
    }
  });

  if (resourceChart) {
    resourceChart.destroy();
  }

  resourceChart = new Chart(resourceChartCanvas, {
    type: 'bar',
    data: {
      labels: resourceNames,
      datasets: [{
        label: 'Resource Load Timeline (ms)',
        data: filteredResources.map(r => [r.startTime, r.startTime + r.duration]),
        backgroundColor: backgroundColors
      }]
    },
    options: {
      indexAxis: 'y',
      scales: {
        x: {
          position: 'top',
          title: {
            display: true,
            text: 'Time (ms)'
          }
        }
      },
      onClick: (event, elements) => {
        if (elements.length > 0) {
          const resourceIndex = elements[0].index;
          const resource = filteredResources[resourceIndex];
          showDrilldownChart(resource);
        }
      }
    }
  });
}

function showDrilldownChart(resource) {
  mainChartContainer.style.display = 'none';
  drilldownChartContainer.style.display = 'block';

  if (drilldownChart) {
    drilldownChart.destroy();
  }

  drilldownChart = new Chart(drilldownChartCanvas, {
    type: 'bar',
    data: {
      labels: [trimResourceName(resource.name.split('/').pop())],
      datasets: [
        { label: 'DNS', data: [resource.dns], backgroundColor: 'rgba(255, 99, 132, 0.6)' },
        { label: 'TCP', data: [resource.tcp], backgroundColor: 'rgba(54, 162, 235, 0.6)' },
        { label: 'Request', data: [resource.request], backgroundColor: 'rgba(255, 206, 86, 0.6)' },
        { label: 'Response', data: [resource.response], backgroundColor: 'rgba(75, 192, 192, 0.6)' }
      ]
    },
    options: {
      indexAxis: 'y',
      scales: {
        x: { stacked: true, title: { display: true, text: 'Time (ms)' } },
        y: { stacked: true }
      }
    }
  });

  const table = `
    <table>
      <thead>
        <tr>
          <th>Phase</th>
          <th>Time (ms)</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td>DNS</td>
          <td>${resource.dns.toFixed(2)}</td>
        </tr>
        <tr>
          <td>TCP</td>
          <td>${resource.tcp.toFixed(2)}</td>
        </tr>
        <tr>
          <td>Request</td>
          <td>${resource.request.toFixed(2)}</td>
        </tr>
        <tr>
          <td>Response</td>
          <td>${resource.response.toFixed(2)}</td>
        </tr>
      </tbody>
    </table>
  `;
  drilldownTableContainer.innerHTML = table;
}

backButton.addEventListener('click', () => {
  drilldownChartContainer.style.display = 'none';
  mainChartContainer.style.display = 'block';
});

// Request data when popup opens
chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
  if (tabs[0] && tabs[0].id) {
    chrome.scripting.executeScript({
      target: { tabId: tabs[0].id },
      func: () => {
        const performance = window.performance || window.mozPerformance || window.msPerformance || window.webkitPerformance || {};

        const getPerformanceData = () => {
          const timing = performance.timing;
          const resources = performance.getEntriesByType('resource');

          const resourceData = resources.map(resource => {
            return {
              name: (resource.name && resource.name.trim()) || resource.initiatorType,
              initiatorType: resource.initiatorType,
              duration: resource.duration,
              startTime: resource.startTime,
              dns: resource.domainLookupEnd - resource.domainLookupStart,
              tcp: resource.connectEnd - resource.connectStart,
              request: resource.responseStart - resource.requestStart,
              response: resource.responseEnd - resource.responseStart
            };
          });
          
          const navigationEntry = performance.getEntriesByType('navigation')[0];
          if (navigationEntry) {
            resourceData.push({
              name: navigationEntry.name.trim() || 'Main Document',
              initiatorType: 'navigation',
              duration: navigationEntry.responseEnd - navigationEntry.startTime,
              startTime: navigationEntry.startTime,
              dns: navigationEntry.domainLookupEnd - navigationEntry.domainLookupStart,
              tcp: navigationEntry.connectEnd - navigationEntry.connectStart,
              request: navigationEntry.responseStart - navigationEntry.requestStart,
              response: navigationEntry.responseEnd - navigationEntry.responseStart
            });
          }

          return {
            loadTime: timing.loadEventEnd - timing.navigationStart,
            resources: resourceData
          };
        };

        chrome.runtime.sendMessage({ 
          action: 'performanceData', 
          data: getPerformanceData() 
        });
      }
    });
  }
});

function trimResourceName(name) {
  const maxLength = 30;
  if (name.length > maxLength) {
    return name.substring(0, maxLength - 3) + '...';
  }
  return name;
}