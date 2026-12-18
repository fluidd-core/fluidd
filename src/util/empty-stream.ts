// Stand-in for Node's `stream`, aliased in vite.config.ts. jmuxer's UMD build requires it
// only for `createStream()` (a Node `Duplex`), which Fluidd never calls.
export default {}
