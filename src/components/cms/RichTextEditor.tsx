import { useEffect, useRef, useState } from 'react'
import { useEditor, EditorContent } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import Underline from '@tiptap/extension-underline'
import Link from '@tiptap/extension-link'
import Image from '@tiptap/extension-image'
import Placeholder from '@tiptap/extension-placeholder'
import {
  Bold,
  Code2,
  Heading2,
  Heading3,
  ImagePlus,
  Italic,
  Link2,
  List,
  ListOrdered,
  Quote,
  Redo2,
  Underline as UnderlineIcon,
  Undo2,
  Video,
} from 'lucide-react'
import { cmsApi } from '../../lib/api'

interface RichTextEditorProps {
  value: string
  onChange: (html: string) => void
}

function toEmbedUrl(rawUrl: string): string | null {
  try {
    const parsed = new URL(rawUrl.trim())
    if (parsed.hostname.includes('youtube.com')) {
      const v = parsed.searchParams.get('v')
      if (v) return `https://www.youtube-nocookie.com/embed/${v}`
      if (parsed.pathname.startsWith('/embed/')) return parsed.toString()
    }
    if (parsed.hostname === 'youtu.be') {
      const id = parsed.pathname.slice(1)
      if (id) return `https://www.youtube-nocookie.com/embed/${id}`
    }
    if (parsed.hostname.includes('vimeo.com')) {
      const id = parsed.pathname.split('/').filter(Boolean)[0]
      if (id) return `https://player.vimeo.com/video/${id}`
    }
    return null
  } catch {
    return null
  }
}

export default function RichTextEditor({ value, onChange }: RichTextEditorProps) {
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [uploading, setUploading] = useState(false)
  const [toolNotice, setToolNotice] = useState('')

  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        heading: { levels: [2, 3, 4] },
      }),
      Underline,
      Link.configure({
        openOnClick: false,
        HTMLAttributes: { rel: 'noopener noreferrer' },
      }),
      Image.configure({
        HTMLAttributes: { class: 'editor-inline-img', loading: 'lazy' },
      }),
      Placeholder.configure({
        placeholder: 'Write structured engineering perspectives, headings, quotes, code blocks, and media...',
      }),
    ],
    content: value,
    onUpdate: ({ editor: ed }) => {
      onChange(ed.getHTML())
    },
  })

  useEffect(() => {
    if (editor && value !== editor.getHTML()) {
      editor.commands.setContent(value || '', { emitUpdate: false })
    }
  }, [value, editor])

  if (!editor) return null

  const insertLink = () => {
    const previousUrl = editor.getAttributes('link').href || ''
    const url = window.prompt('Enter hyperlink URL (https://...)', previousUrl)
    if (url === null) return
    if (url.trim() === '') {
      editor.chain().focus().unsetLink().run()
      return
    }
    editor.chain().focus().setLink({ href: url.trim() }).run()
  }

  const handleImageFile = async (file: File) => {
    setUploading(true)
    setToolNotice('')
    try {
      const alt = window.prompt('Enter descriptive alt text for this image:', file.name.replace(/\.[^.]+$/, '')) ?? ''
      const res = await cmsApi.adminUploadMedia(file, alt)
      editor.chain().focus().setImage({ src: res.media.url, alt: res.media.alt_text || alt }).run()
    } catch (err) {
      setToolNotice(err instanceof Error ? err.message : 'Image upload failed')
    } finally {
      setUploading(false)
    }
  }

  const insertVideoEmbed = () => {
    const raw = window.prompt('Enter a YouTube or Vimeo URL to embed:')
    if (!raw) return
    const embedUrl = toEmbedUrl(raw)
    if (!embedUrl) {
      setToolNotice('Only YouTube and Vimeo URLs are supported for embeds.')
      return
    }
    setToolNotice('')
    editor
      .chain()
      .focus()
      .insertContent(`<iframe src="${embedUrl}" title="Embedded video" allowfullscreen="true"></iframe><p></p>`)
      .run()
  }

  return (
    <div className="tiptap-shell">
      <div className="tiptap-toolbar" role="toolbar" aria-label="Rich text formatting">
        <button
          type="button"
          className={editor.isActive('heading', { level: 2 }) ? 'active' : ''}
          onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}
          title="Heading 2"
        >
          <Heading2 size={15} />
        </button>
        <button
          type="button"
          className={editor.isActive('heading', { level: 3 }) ? 'active' : ''}
          onClick={() => editor.chain().focus().toggleHeading({ level: 3 }).run()}
          title="Heading 3"
        >
          <Heading3 size={15} />
        </button>
        <span className="toolbar-sep" />
        <button
          type="button"
          className={editor.isActive('bold') ? 'active' : ''}
          onClick={() => editor.chain().focus().toggleBold().run()}
          title="Bold"
        >
          <Bold size={15} />
        </button>
        <button
          type="button"
          className={editor.isActive('italic') ? 'active' : ''}
          onClick={() => editor.chain().focus().toggleItalic().run()}
          title="Italic"
        >
          <Italic size={15} />
        </button>
        <button
          type="button"
          className={editor.isActive('underline') ? 'active' : ''}
          onClick={() => editor.chain().focus().toggleUnderline().run()}
          title="Underline"
        >
          <UnderlineIcon size={15} />
        </button>
        <span className="toolbar-sep" />
        <button
          type="button"
          className={editor.isActive('bulletList') ? 'active' : ''}
          onClick={() => editor.chain().focus().toggleBulletList().run()}
          title="Bullet list"
        >
          <List size={15} />
        </button>
        <button
          type="button"
          className={editor.isActive('orderedList') ? 'active' : ''}
          onClick={() => editor.chain().focus().toggleOrderedList().run()}
          title="Numbered list"
        >
          <ListOrdered size={15} />
        </button>
        <button
          type="button"
          className={editor.isActive('blockquote') ? 'active' : ''}
          onClick={() => editor.chain().focus().toggleBlockquote().run()}
          title="Quotation"
        >
          <Quote size={15} />
        </button>
        <button
          type="button"
          className={editor.isActive('codeBlock') ? 'active' : ''}
          onClick={() => editor.chain().focus().toggleCodeBlock().run()}
          title="Code block"
        >
          <Code2 size={15} />
        </button>
        <span className="toolbar-sep" />
        <button
          type="button"
          className={editor.isActive('link') ? 'active' : ''}
          onClick={insertLink}
          title="Insert link"
        >
          <Link2 size={15} />
        </button>
        <button
          type="button"
          disabled={uploading}
          onClick={() => fileInputRef.current?.click()}
          title="Upload and insert image"
        >
          <ImagePlus size={15} />
        </button>
        <button type="button" onClick={insertVideoEmbed} title="Embed YouTube or Vimeo video">
          <Video size={15} />
        </button>
        <span className="toolbar-sep" />
        <button
          type="button"
          onClick={() => editor.chain().focus().undo().run()}
          disabled={!editor.can().undo()}
          title="Undo"
        >
          <Undo2 size={15} />
        </button>
        <button
          type="button"
          onClick={() => editor.chain().focus().redo().run()}
          disabled={!editor.can().redo()}
          title="Redo"
        >
          <Redo2 size={15} />
        </button>
      </div>

      <input
        ref={fileInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/avif"
        hidden
        onChange={(e) => {
          const f = e.target.files?.[0]
          if (f) handleImageFile(f)
          e.target.value = ''
        }}
      />

      {toolNotice && <div className="tiptap-notice">{toolNotice}</div>}

      <EditorContent editor={editor} className="tiptap-surface" />
    </div>
  )
}
