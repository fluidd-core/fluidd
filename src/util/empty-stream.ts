// Stand-in for Node's `stream` in jmuxer's build (see `vite.config.jmuxer-stream.ts`).
// jmuxer requires it only for `createStream()` (a Node `Duplex`), which Fluidd never calls.
export default {}
