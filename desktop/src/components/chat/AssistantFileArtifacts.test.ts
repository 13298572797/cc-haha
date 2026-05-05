import { describe, expect, it } from 'vitest'
import { extractArtifactCandidates, selectDisplayFiles } from './AssistantFileArtifacts'

describe('AssistantFileArtifacts', () => {
  it('detects a generated Word document from Chinese assistant text', () => {
    expect(extractArtifactCandidates('我已经生成文件：`九年级化学试卷.docx`，你可以下载查看。')).toContain(
      '九年级化学试卷.docx',
    )
  })

  it('uses markdown link targets when the assistant includes a file link', () => {
    expect(
      extractArtifactCandidates('[九年级化学试卷.docx](./exports/九年级化学试卷.docx)'),
    ).toContain('./exports/九年级化学试卷.docx')
  })

  it('detects plain Chinese filenames without markdown formatting', () => {
    expect(extractArtifactCandidates('附件就是：九年级化学试卷.docx，可以下载。')).toContain(
      '九年级化学试卷.docx',
    )
  })

  it('detects generated code files too', () => {
    expect(extractArtifactCandidates('已更新 `src/pages/ActiveSession.tsx`，可以点开查看。')).toContain(
      'src/pages/ActiveSession.tsx',
    )
  })

  it('normalizes Windows extended-length paths from tool attachments', () => {
    expect(
      extractArtifactCandidates('附件：`\\\\?\\C:\\Users\\Administrator\\Desktop\\CLAW CODE\\九年级化学试卷.docx`'),
    ).toContain('C:\\Users\\Administrator\\Desktop\\CLAW CODE\\九年级化学试卷.docx')
  })

  it('detects unquoted Windows artifact paths that contain spaces', () => {
    expect(
      extractArtifactCandidates('Saved file at C:\\Users\\Administrator\\Desktop\\CLAW CODE\\exam paper.docx and it is ready.'),
    ).toContain('C:\\Users\\Administrator\\Desktop\\CLAW CODE\\exam paper.docx')
  })

  it('shows only Word documents when a generated Word reply also mentions process files', () => {
    const files = [
      { name: 'create_physics_exam_doc.py', path: 'C:\\workspace\\create_physics_exam_doc.py' },
      { name: 'cc-haha-main.zip', path: 'C:\\workspace\\cc-haha-main.zip' },
      { name: 'pdf_verify_page1.png', path: 'C:\\workspace\\pdf_verify_page1.png' },
      { name: 'physics-exam.docx', path: 'C:\\workspace\\physics-exam.docx' },
    ]

    expect(
      selectDisplayFiles(files, 'The Word document is ready: physics-exam.docx. You can download it now.').map(
        (file) => file.name,
      ),
    ).toEqual(['physics-exam.docx'])
  })

  it('keeps the final document for the generated-file system message', () => {
    const files = [
      { name: 'create_physics_exam_doc.py', path: 'C:\\workspace\\create_physics_exam_doc.py' },
      { name: 'cc-haha-main.zip', path: 'C:\\workspace\\cc-haha-main.zip' },
      { name: 'make_chem_exam.py', path: 'C:\\workspace\\make_chem_exam.py' },
      { name: 'pdf_verify_page1.png', path: 'C:\\workspace\\pdf_verify_page1.png' },
      { name: 'pdf_verify_req.json', path: 'C:\\workspace\\pdf_verify_req.json' },
      { name: 'physics-exam.docx', path: 'C:\\workspace\\physics-exam.docx' },
      { name: 'restart-llm-qwen.log', path: 'C:\\workspace\\restart-llm-qwen.log' },
    ]
    const generatedMessage = '\u6587\u4ef6\u5df2\u751f\u6210\uff0c\u53ef\u4ee5\u5728\u5f53\u524d\u5bf9\u8bdd\u4e2d\u6253\u5f00\u6216\u4e0b\u8f7d\u3002'

    expect(selectDisplayFiles(files, generatedMessage).map((file) => file.name)).toEqual(['physics-exam.docx'])
  })
})
