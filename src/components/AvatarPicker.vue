<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref } from 'vue'
import { fileToAvatar, videoFrameToAvatar } from '../avatar'
import { paletteOf } from '../palette'
import { t } from '../i18n'

const props = defineProps<{
  avatar?: string
  name: string
  /** 调色板 key，用作没有照片时的底色 */
  color: string
}>()

const emit = defineEmits<{
  (e: 'change', avatar: string | undefined): void
}>()

const pal = computed(() => paletteOf(props.color))
const initial = computed(() => props.name.trim().slice(0, 1) || '?')
const error = ref('')

const cameraInput = ref<HTMLInputElement | null>(null)
const galleryInput = ref<HTMLInputElement | null>(null)

// ---- 实时取景（getUserMedia） ----
const cameraOpen = ref(false)
const ready = ref(false)
const facing = ref<'user' | 'environment'>('user')
const videoEl = ref<HTMLVideoElement | null>(null)
let stream: MediaStream | null = null
/** 每次打开 / 关闭 / 切换镜头都递增，用来丢弃过期的异步结果 */
let session = 0

function canUseLiveCamera(): boolean {
  return (
    typeof window !== 'undefined' &&
    window.isSecureContext &&
    !!navigator.mediaDevices?.getUserMedia
  )
}

function stopStream() {
  stream?.getTracks().forEach((t) => t.stop())
  stream = null
  ready.value = false
}

function closeCamera() {
  session++
  cameraOpen.value = false
  stopStream()
}

async function startStream() {
  const my = ++session
  stopStream()
  await nextTick()
  try {
    const s = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: facing.value, width: { ideal: 720 }, height: { ideal: 720 } },
      audio: false,
    })
    if (my !== session) {
      // 等待授权期间用户已关闭或切换了镜头
      s.getTracks().forEach((t) => t.stop())
      return
    }
    stream = s
    const v = videoEl.value
    if (!v) {
      closeCamera()
      return
    }
    v.srcObject = s
    await v.play().catch(() => {})
    ready.value = true
  } catch (e) {
    if (my !== session) return
    closeCamera()
    const errName = e instanceof DOMException ? e.name : ''
    error.value =
      errName === 'NotAllowedError' || errName === 'SecurityError'
        ? t('avatar.errDenied')
        : errName === 'NotFoundError'
          ? t('avatar.errNotFound')
          : t('avatar.errOpen')
  }
}

function openCamera() {
  error.value = ''
  // 非安全上下文（如通过局域网 IP 的 http 访问）浏览器禁用摄像头，退回系统相机
  if (!canUseLiveCamera()) {
    cameraInput.value?.click()
    return
  }
  cameraOpen.value = true
  startStream()
}

function flip() {
  facing.value = facing.value === 'user' ? 'environment' : 'user'
  startStream()
}

function capture() {
  const v = videoEl.value
  if (!v) return
  try {
    // 前置镜头取景是镜像的，截图也镜像，保证和用户看到的一致
    emit('change', videoFrameToAvatar(v, facing.value === 'user'))
    closeCamera()
  } catch (e) {
    error.value = e instanceof Error ? e.message : t('avatar.errCapture')
  }
}

async function onFile(e: Event) {
  const input = e.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (!file) return
  error.value = ''
  try {
    emit('change', await fileToAvatar(file))
  } catch (err) {
    error.value = err instanceof Error ? err.message : t('avatar.errRead')
  }
}

onBeforeUnmount(() => {
  session++
  stopStream()
})
</script>

<template>
  <div class="avatar-picker">
    <div class="ap-preview" :style="{ background: pal.main, color: pal.deep }">
      <img v-if="avatar" class="ap-img" :src="avatar" alt="" />
      <span v-else>{{ initial }}</span>
    </div>
    <div class="ap-body">
      <div class="ap-actions">
        <button class="btn small ap-open-camera" @click="openCamera">{{ t('avatar.take') }}</button>
        <button class="btn small ghost ap-open-gallery" @click="galleryInput?.click()">{{ t('avatar.gallery') }}</button>
        <button v-if="avatar" class="btn small ghost ap-remove" @click="emit('change', undefined)">{{ t('avatar.remove') }}</button>
      </div>
      <p v-if="error" class="ap-error">{{ error }}</p>
      <p v-else class="ap-hint">{{ t('avatar.hint') }}</p>
    </div>
    <input
      ref="cameraInput"
      class="ap-file ap-file-camera"
      type="file"
      accept="image/*"
      capture="user"
      @change="onFile"
    />
    <input ref="galleryInput" class="ap-file ap-file-gallery" type="file" accept="image/*" @change="onFile" />

    <Teleport to="body">
      <div v-if="cameraOpen" class="sheet-wrap" @click.self="closeCamera">
        <div class="sheet">
          <div class="sheet-title">{{ t('avatar.take') }}</div>
          <video
            ref="videoEl"
            class="ap-video"
            :class="{ mirror: facing === 'user' }"
            autoplay
            playsinline
            muted
          ></video>
          <div class="sheet-actions">
            <button class="btn ghost" @click="closeCamera">{{ t('common.cancel') }}</button>
            <button class="btn ghost" @click="flip">{{ t('avatar.flip') }}</button>
            <button class="btn primary ap-capture" :disabled="!ready" @click="capture">{{ t('avatar.take') }}</button>
          </div>
        </div>
      </div>
    </Teleport>
  </div>
</template>
