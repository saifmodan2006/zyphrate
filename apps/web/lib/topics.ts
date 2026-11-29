export const topics = {
  'download-speed': [
    'What is download speed?',
    'Download speed is the rate at which your device receives data.',
    'Higher throughput helps when downloading a large file or streaming to multiple screens. A single test observes a particular server path. Server congestion and WiFi interference can lower that result.',
    'Compare several tests on the same node under similar conditions, then test over Ethernet if you want to separate the wireless link from the rest of the path.',
  ],
  'upload-speed': [
    'What is upload speed?',
    'Upload speed is the rate at which your device sends data.',
    'Video calls, cloud backups and uploads all use upstream capacity. An upload test can only count data the endpoint confirms receiving. Unexpected gaps in server acknowledgements reduce confidence.',
    'Pause cloud backups and repeat the measurement. Compare both the upstream rate and loaded response time to assess how an active transfer affects other work.',
  ],
  ping: [
    'What is ping?',
    'Ping commonly means round-trip latency, or how long it takes to get a reply.',
    'Traditional ping sends ICMP echo packets. Zyphrate in the browser sends HTTP requests, which include scheduling, protocol and endpoint overhead. The median gives a typical reply while P95 makes slow responses easier to spot.',
    'Use the same test server for comparisons. Latency to that server can be quite different from latency to a game or conferencing service.',
  ],
  jitter: [
    'What is jitter?',
    'Jitter describes how much latency changes from one request to the next.',
    'Two sets of probes can have similar median latency and very different variability. Zyphrate reports the mean absolute difference between successive idle HTTP measurements. Occasional spikes can make voice and gameplay feel less consistent.',
    'Repeat against the same node with other traffic paused, then compare WiFi and Ethernet. Check loaded latency as well as jitter.',
  ],
  'packet-loss': [
    'What is packet loss?',
    'Packet loss occurs when a network packet fails to arrive.',
    'A reliable protocol can retransmit missing data. Browser HTTP results therefore cannot identify packet loss from failed requests or slow transfers. A controlled packet-level or real-time protocol needs its own loss measurement.',
    'Look for an explicit packet-loss methodology and sample count. Zyphrate reports this measurement as unavailable in the HTTP test.',
  ],
  bufferbloat: [
    'What is bufferbloat?',
    'Bufferbloat is excess latency caused by persistent queues during traffic.',
    'A network can deliver high throughput while small requests wait behind large transfers. Compare loaded download and upload latency separately with idle latency to see where delay grows. A busy endpoint or other household traffic can produce similar symptoms.',
    'Repeat using a wired connection with competing transfers paused. Compare tests before and after adjustments to a supported router’s queue-management settings.',
  ],
  'improve-wifi': [
    'How to improve WiFi performance',
    'Measure where wireless coverage and reliability change.',
    'Rooms at the edge of coverage can have lower signal and more variability. Signal alone does not measure interference or congestion. Keep measured readings distinct from any estimated coverage on a floor plan.',
    'Test near the router, then in the room that has problems. Try a clearer location or a wired baseline and repeat under similar activity and server conditions.',
  ],
  gaming: [
    'Internet performance for gaming',
    'Online games depend on stable response times and usually use modest throughput.',
    'Game requirements vary by title and region. Downloading updates benefits from higher throughput, whereas play can be affected by variable latency and queueing. HTTP RTT to Zyphrate’s server is useful for comparison and cannot measure traffic to a specific game server.',
    'Measure idle and loaded response times during the hours you play. Use a relevant, authorized test region and compare WiFi with Ethernet.',
  ],
  'video-calls': [
    'Internet performance for video calls',
    'Video calls depend on upstream and downstream capacity as well as stable delays.',
    'Resolution, screen sharing and participant count affect bandwidth use. Unstable upload can affect what others see even when your own video looks clear. Short speed tests describe a limited snapshot.',
    'Check requirements from your conferencing provider and test near the time you expect to call. Temporarily pause competing uploads if loaded latency rises.',
  ],
  'wifi-vs-ethernet': [
    'WiFi versus Ethernet',
    'Wireless and wired links reach the same router through different local paths.',
    'WiFi is affected by channel use, obstruction and signal conditions. Ethernet avoids wireless interference and has its own link capacity. An internet speed test covers both the local link and the route through the network.',
    'Use the same device, node and test profile and change only the local link. Compare median throughput, jitter and loaded latency across repeated tests.',
  ],
  'mbps-vs-mbs': [
    'Mbps versus MB/s',
    'Mbps counts megabits per second. MB/s counts megabytes per second.',
    'There are eight bits in a byte. Using decimal units, divide Mbps by eight for MB/s. A 100 Mbps connection transfers at up to 12.5 MB/s before contention and protocol overhead. MiB is a binary unit of 1,048,576 bytes.',
    'Use Zyphrate’s network calculator to estimate file-transfer duration with decimal MB and Mbps.',
  ],
} as const;
