import type { WebContents } from 'electron'
import type { RuntimeRpcResponse } from '../../../shared/remote-runtime/rpc/runtime-rpc-envelope'

export type ActiveRuntimeStream = {
  sender: WebContents
  controller: AbortController
  deliver: (response: RuntimeRpcResponse<unknown>) => void
}

export function releaseRuntimeStream(
  activeStreams: Map<string, ActiveRuntimeStream>,
  streamKey: string,
  subscriptionId: string,
  entry: ActiveRuntimeStream,
  senderSubscriptions: Map<string, AbortController>
): void {
  if (activeStreams.get(streamKey) === entry) {
    activeStreams.delete(streamKey)
  }
  if (senderSubscriptions.get(subscriptionId) === entry.controller) {
    senderSubscriptions.delete(subscriptionId)
  }
}
