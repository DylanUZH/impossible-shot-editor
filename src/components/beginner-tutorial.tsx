import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { GraduationCap, X, ArrowLeft, ArrowRight } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'
import { useEditorStore } from '@/shared/state/editor'

const SEEN_KEY = 'impossible-shot:beginner-tutorial:v1'
const STEPS = [
  {
    title: 'Import your footage',
    text: 'Start with a short video from your computer. In the Media panel, click Import (the folder icon) and select your file.',
    task: 'Try it: import one video clip.',
  },
  {
    title: 'Build your timeline',
    text: 'The timeline is where you arrange your video. Drag a clip from the Media panel onto an empty video track at the bottom. Drag it left or right to change when it appears.',
    task: 'Try it: place your clip at the beginning of the timeline.',
  },
  {
    title: 'Watch your edit',
    text: 'The preview shows your current edit. Click the Play button underneath it to play or pause. Click the timeline ruler to move the playhead (the vertical line) to another moment.',
    task: 'Try it: play your clip, pause it, and move to a different moment.',
  },
  {
    title: 'Trim your clip',
    text: 'With the Select Tool active, drag the left or right edge of your clip inwards to shorten it. This removes unwanted footage from the beginning or end without changing the original file.',
    task: 'Try it: shorten the end of your clip a little.',
  },
  {
    title: 'Make a cut',
    text: 'Choose the Razor Tool (scissors) and click inside your clip to split it into two pieces. Switch back to the Select Tool (arrow), select one piece, and press Delete or Backspace to remove it. Use Undo (Ctrl/Cmd + Z) if you make a mistake.',
    task: 'Try it: split your clip, delete a piece, then undo if you want it back.',
  },
  {
    title: 'Change the image',
    text: 'Select a clip in the timeline. The Properties panel on the right lets you adjust its Transform settings, such as Position or Scale. Experiment with these to reframe your shot.',
    task: 'Try it: adjust the scale or position of the selected clip.',
  },
  {
    title: 'Export your creation',
    text: 'When you are happy with your edit, click Export → Export Video. Choose your settings (MP4 is a good starting point), render the video and download it. You can then upload your finished shot to The Impossible Shot website.',
    task: 'Try it: open the export menu, or export your practice video if you are ready.',
  },
] as const

type Rect = { left: number; top: number; width: number; height: number }
const sameRect = (a: Rect | null, b: Rect | null) =>
  a === b || (a !== null && b !== null && a.left === b.left && a.top === b.top && a.width === b.width && a.height === b.height)

function visible(element: Element | null): element is HTMLElement {
  if (!(element instanceof HTMLElement) || element.closest('[inert], [hidden]')) return false
  const rect = element.getBoundingClientRect()
  return rect.width > 0 && rect.height > 0 && rect.right > 0 && rect.bottom > 0 &&
    rect.left < window.innerWidth && rect.top < window.innerHeight &&
    getComputedStyle(element).visibility !== 'hidden'
}

function byAttribute(attribute: string, value: string) {
  return Array.from(document.querySelectorAll<HTMLElement>(`[${attribute}]`))
    .find((element) => element.getAttribute(attribute) === value && visible(element)) ?? null
}

function placeCard(rect: Rect | null, width: number, height: number) {
  const margin = 12
  const viewportWidth = window.innerWidth
  const viewportHeight = window.innerHeight
  const maxX = Math.max(margin, viewportWidth - width - margin)
  const maxY = Math.max(margin, viewportHeight - height - margin)
  const clampX = (x: number) => Math.min(maxX, Math.max(margin, x))
  const clampY = (y: number) => Math.min(maxY, Math.max(margin, y))
  if (!rect) return { left: maxX, top: 70 }
  const right = rect.left + rect.width
  const bottom = rect.top + rect.height
  if (right + margin + width <= viewportWidth - margin) return { left: right + margin, top: clampY(rect.top) }
  if (rect.left - margin - width >= margin) return { left: rect.left - margin - width, top: clampY(rect.top) }
  if (bottom + margin + height <= viewportHeight - margin) return { left: clampX(rect.left), top: bottom + margin }
  if (rect.top - margin - height >= margin) return { left: clampX(right - width), top: rect.top - margin - height }
  // If a panel occupies most of the screen, put the card in the opposite corner.
  return { left: maxX, top: rect.top > viewportHeight / 2 ? margin : maxY }
}

export function BeginnerTutorial() {
  const { t } = useTranslation()
  const [open, setOpen] = useState(() => {
    try { return !window.localStorage.getItem(SEEN_KEY) } catch { return false }
  })
  const [step, setStep] = useState(-1)
  const [targetRect, setTargetRect] = useState<Rect | null>(null)
  const [position, setPosition] = useState({ left: 12, top: 70 })
  const startButton = useRef<HTMLButtonElement>(null)
  const card = useRef<HTMLElement>(null)

  function closeTutorial() {
    try { window.localStorage.setItem(SEEN_KEY, '1') } catch { /* Optional persistence */ }
    setOpen(false)
    setStep(-1)
    startButton.current?.focus()
  }

  function startTutorial() {
    const editor = useEditorStore.getState()
    editor.setWorkspace('edit')
    editor.setActiveTab('media')
    editor.setLeftSidebarOpen(true)
    editor.setRightSidebarOpen(true)
    editor.setClipInspectorTab('video')
    setStep(0)
  }

  useEffect(() => {
    if (open) card.current?.focus()
  }, [open])

  useEffect(() => {
    if (!open) return
    function update() {
      let target: HTMLElement | null = null
      const timeline = () => byAttribute('aria-label', t('timeline.region'))
      if (step === -1) target = startButton.current
      if (step === 0) {
        // The Import button is immediately before its More Options button in Media Library.
        const more = byAttribute('aria-label', t('media.library.importMoreOptions'))
        const importButton = more?.previousElementSibling ?? null
        target = visible(importButton) ? importButton : byAttribute('data-tooltip', t('editor.mediaSidebar.media'))
      }
      if (step === 1 || step === 3) target = timeline()
      if (step === 2) target = byAttribute('aria-label', 'Program monitor')
      if (step === 4) target = byAttribute('aria-label', t('timeline.header.razorTool')) ?? timeline()
      if (step === 5) {
        const header = Array.from(document.querySelectorAll<HTMLElement>('h2')).find((element) =>
          visible(element) && element.textContent?.includes(t('editor.propertiesSidebar.title')))
        target = header?.parentElement?.parentElement ?? byAttribute('aria-label', t('editor.propertiesSidebar.showPanel'))
      }
      if (step === 6) target = document.querySelector<HTMLElement>('[data-tutorial-export]')
      const box = visible(target) ? target.getBoundingClientRect() : null
      const next = box ? {
        left: Math.max(0, Math.round(box.left)), top: Math.max(0, Math.round(box.top)),
        width: Math.round(Math.min(window.innerWidth, box.right) - Math.max(0, box.left)),
        height: Math.round(Math.min(window.innerHeight, box.bottom) - Math.max(0, box.top)),
      } : null
      setTargetRect((previous) => sameRect(previous, next) ? previous : next)
      const cardWidth = card.current?.offsetWidth ?? Math.min(340, window.innerWidth - 24)
      const cardHeight = card.current?.offsetHeight ?? 240
      const timelineBox = step === 4 ? timeline()?.getBoundingClientRect() : null
      const placement = placeCard(timelineBox ?? next, cardWidth, cardHeight)
      setPosition((previous) => previous.left === placement.left && previous.top === placement.top ? previous : placement)
    }
    update()
    // Recheck only while open: the lazy timeline, collapsible panels and project layout can move.
    const interval = window.setInterval(update, 150)
    window.addEventListener('resize', update)
    return () => {
      window.clearInterval(interval)
      window.removeEventListener('resize', update)
    }
  }, [open, step, t])

  return (
    <>
      <Button
        ref={startButton}
        type="button"
        variant="outline"
        size="sm"
        className="gap-1.5"
        aria-label="Beginner tutorial"
        aria-expanded={open}
        onClick={() => { setStep(-1); setOpen(true) }}
      >
        <GraduationCap className="h-4 w-4" aria-hidden="true" />
        Tutorial
      </Button>
      {open && createPortal(
        <>
          {targetRect && (
            <div
              aria-hidden="true"
              className="pointer-events-none fixed z-[41] rounded-md border-2 border-primary"
              style={{ ...targetRect, boxShadow: '0 0 0 3px color-mix(in srgb, var(--primary) 30%, transparent)' }}
            />
          )}
          <section
            ref={card}
            role="region"
            aria-label="Beginner tutorial"
            tabIndex={-1}
            onKeyDown={(event) => {
              event.stopPropagation()
              if (event.key === 'Escape') closeTutorial()
            }}
            className="fixed z-[42] flex flex-col gap-3 rounded-lg border border-primary/60 bg-popover p-4 text-popover-foreground shadow-2xl outline-none"
            style={{ ...position, width: 'min(340px, calc(100vw - 24px))', maxHeight: 'calc(100vh - 24px)', overflowY: 'auto' }}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-primary">
                <GraduationCap className="h-4 w-4" aria-hidden="true" />
                {step < 0 ? 'QUICK START' : `STEP ${step + 1} OF ${STEPS.length}`}
              </div>
              <Button variant="ghost" size="icon" className="h-7 w-7" aria-label="Close tutorial" onClick={closeTutorial}>
                <X className="h-4 w-4" aria-hidden="true" />
              </Button>
            </div>
            <div className="h-1.5 overflow-hidden rounded-full bg-muted" aria-hidden="true">
              <div className="h-full rounded-full bg-primary" style={{ width: `${((step + 1) / STEPS.length) * 100}%` }} />
            </div>
            <div aria-live="polite" className="space-y-2">
              <h2 className="text-lg font-semibold leading-tight">{step < 0 ? 'New to video editing?' : STEPS[step]?.title}</h2>
              <p className="text-sm leading-relaxed text-muted-foreground">
                {step < 0 ? 'Learn the essentials in seven short steps. Follow along in your own project, using the real editor. You can skip a step or close this guide at any time.' : STEPS[step]?.text}
              </p>
              {step >= 0 && (
                <p className="rounded-md bg-muted px-3 py-2 text-sm font-medium leading-relaxed">{STEPS[step]?.task}</p>
              )}
            </div>
            <div className="flex items-center justify-between gap-2">
              {step < 0 ? (
                <>
                  <Button variant="ghost" size="sm" onClick={closeTutorial}>Not now</Button>
                  <Button size="sm" onClick={startTutorial}>Start tutorial <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" /></Button>
                </>
              ) : (
                <>
                  <Button variant="outline" size="sm" onClick={() => setStep((s) => s - 1)}><ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" /> Back</Button>
                  <Button size="sm" onClick={() => step === STEPS.length - 1 ? closeTutorial() : setStep((s) => s + 1)}>
                    {step === STEPS.length - 1 ? 'Finish' : 'Next'} <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Button>
                </>
              )}
            </div>
          </section>
        </>,
        document.body,
      )}
    </>
  )
}
