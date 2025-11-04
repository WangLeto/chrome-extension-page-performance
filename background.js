chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === 'performanceData') {
    chrome.runtime.sendMessage(request);
  }
});