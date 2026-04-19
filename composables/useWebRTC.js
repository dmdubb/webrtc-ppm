// composables/useWebRTC.js
// Manages the RTCPeerConnection lifecycle on top of the signaling composable.
// Handles offer/answer/ICE exchange, local/remote media streams, and call teardown.

export const useWebRTC = (signaling) => {
  // ── State ──────────────────────────────────────────────────────────────────
  const localStream = ref(null)
  const remoteStream = ref(null)
  const callStatus = ref('idle')  // 'idle'|'connecting'|'connected'|'ended'
  const isMuted = ref(false)
  const isCameraOff = ref(false)
  const hasRemoteVideo = ref(false)
  const connectionQuality = ref('unknown') // 'good'|'fair'|'poor'|'unknown'

  // ── Internal ───────────────────────────────────────────────────────────────
  let pc = null
  let statsInterval = null

  // ── Wire up signaling events ───────────────────────────────────────────────

  signaling.onOffer(async (sdp) => {
    if (!pc) return
    await pc.setRemoteDescription({ type: 'offer', sdp })
    const answer = await pc.createAnswer()
    await pc.setLocalDescription(answer)
    signaling.sendAnswer(answer.sdp)
  })

  signaling.onAnswer(async (sdp) => {
    if (!pc) return
    await pc.setRemoteDescription({ type: 'answer', sdp })
  })

  signaling.onIceCandidate(async (candidate) => {
    if (!pc || !candidate) return
    try {
      await pc.addIceCandidate(new RTCIceCandidate(candidate))
    } catch (e) {
      console.warn('[webrtc] Failed to add ICE candidate:', e)
    }
  })

  signaling.onPeerJoined(async () => {
    // Host creates the offer once caller joins
    if (signaling.currentRoom.value?.role === 'host') {
      await createOffer()
    }
  })

  signaling.onPeerLeft(() => {
    hangup('peer_left')
  })

  signaling.onSessionEnded((reason) => {
    hangup(reason)
  })

  // ── Public API ─────────────────────────────────────────────────────────────

  /**
   * Acquire camera + mic and create the RTCPeerConnection.
   * Call this after signaling.joinRoom().
   */
  const startCall = async (videoConstraints = true, audioConstraints = true) => {
    callStatus.value = 'connecting'

    // Get local media
    localStream.value = await navigator.mediaDevices.getUserMedia({
      video: videoConstraints,
      audio: audioConstraints,
    })

    _createPeerConnection()

    // Add local tracks to connection
    localStream.value.getTracks().forEach(track => {
      pc.addTrack(track, localStream.value)
    })
  }

  /**
   * End the call, stop media, close connection.
   */
  const hangup = (reason = 'local') => {
    if (callStatus.value === 'ended') return
    callStatus.value = 'ended'

    _stopStats()
    _closePeerConnection()
    _stopLocalStream()

    remoteStream.value = null
    hasRemoteVideo.value = false
  }

  /**
   * Toggle microphone mute.
   */
  const toggleMute = () => {
    if (!localStream.value) return
    const audioTracks = localStream.value.getAudioTracks()
    audioTracks.forEach(t => { t.enabled = !t.enabled })
    isMuted.value = !isMuted.value
  }

  /**
   * Toggle camera on/off.
   */
  const toggleCamera = () => {
    if (!localStream.value) return
    const videoTracks = localStream.value.getVideoTracks()
    videoTracks.forEach(t => { t.enabled = !t.enabled })
    isCameraOff.value = !isCameraOff.value
  }

  // ── Internal helpers ───────────────────────────────────────────────────────

  const _createPeerConnection = () => {
    const configuration = {
      iceServers: signaling.iceServers.value,
      iceTransportPolicy: 'all',
      bundlePolicy: 'max-bundle',
      rtcpMuxPolicy: 'require',
    }

    pc = new RTCPeerConnection(configuration)

    // Remote stream assembly
    const remote = new MediaStream()
    remoteStream.value = remote

    pc.ontrack = (event) => {
      event.streams[0]?.getTracks().forEach(track => {
        remote.addTrack(track)
      })
      hasRemoteVideo.value = remote.getVideoTracks().length > 0
    }

    // ICE candidate → signaling
    pc.onicecandidate = (event) => {
      if (event.candidate) {
        signaling.sendIceCandidate(event.candidate.toJSON())
      }
    }

    // Connection state monitoring
    pc.onconnectionstatechange = () => {
      if (pc.connectionState === 'connected') {
        callStatus.value = 'connected'
        _startStats()
      } else if (['disconnected', 'failed', 'closed'].includes(pc.connectionState)) {
        if (callStatus.value !== 'ended') hangup('connection_lost')
      }
    }

    pc.oniceconnectionstatechange = () => {
      if (pc.iceConnectionState === 'failed') {
        pc.restartIce()
      }
    }
  }

  const createOffer = async () => {
    if (!pc) return
    const offer = await pc.createOffer({
      offerToReceiveVideo: true,
      offerToReceiveAudio: true,
    })
    await pc.setLocalDescription(offer)
    signaling.sendOffer(offer.sdp)
  }

  const _closePeerConnection = () => {
    if (pc) {
      pc.ontrack = null
      pc.onicecandidate = null
      pc.onconnectionstatechange = null
      pc.oniceconnectionstatechange = null
      pc.close()
      pc = null
    }
  }

  const _stopLocalStream = () => {
    if (localStream.value) {
      localStream.value.getTracks().forEach(t => t.stop())
      localStream.value = null
    }
  }

  /**
   * Poll WebRTC stats every 5s to estimate connection quality.
   */
  const _startStats = () => {
    statsInterval = setInterval(async () => {
      if (!pc) return
      const stats = await pc.getStats()
      let totalPacketLoss = 0
      let totalPackets = 0

      stats.forEach(report => {
        if (report.type === 'inbound-rtp' && report.kind === 'video') {
          totalPackets += (report.packetsReceived || 0)
          totalPacketLoss += (report.packetsLost || 0)
        }
      })

      if (totalPackets > 0) {
        const lossRate = totalPacketLoss / (totalPackets + totalPacketLoss)
        if (lossRate < 0.02) connectionQuality.value = 'good'
        else if (lossRate < 0.05) connectionQuality.value = 'fair'
        else connectionQuality.value = 'poor'
      }
    }, 5000)
  }

  const _stopStats = () => {
    if (statsInterval) {
      clearInterval(statsInterval)
      statsInterval = null
    }
  }

  // Cleanup on component unmount
  onUnmounted(() => {
    hangup('unmounted')
  })

  return {
    localStream,
    remoteStream,
    callStatus,
    isMuted,
    isCameraOff,
    hasRemoteVideo,
    connectionQuality,
    startCall,
    hangup,
    toggleMute,
    toggleCamera,
  }
}
