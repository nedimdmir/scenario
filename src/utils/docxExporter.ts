import {
  AlignmentType,
  BorderStyle,
  Document,
  HeadingLevel,
  Packer,
  PageBreak,
  Paragraph,
  TextRun,
} from 'docx';
import type { Project } from '../types/project.ts';
import { isRichHtml, stripHtml } from './entityTracker.ts';

function parseInlineRuns(text: string, font: string, sizeHalfPt: number): TextRun[] {
  const runs: TextRun[] = [];
  const regex = /(\*\*[^*]+\*\*|\*[^*]+\*)/g;
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = regex.exec(text)) !== null) {
    if (m.index > last) {
      runs.push(new TextRun({ text: text.slice(last, m.index), font, size: sizeHalfPt }));
    }
    const token = m[0];
    if (token.startsWith('**')) {
      runs.push(new TextRun({ text: token.slice(2, -2), bold: true, font, size: sizeHalfPt }));
    } else {
      runs.push(new TextRun({ text: token.slice(1, -1), italics: true, font, size: sizeHalfPt }));
    }
    last = m.index + token.length;
  }
  if (last < text.length) {
    runs.push(new TextRun({ text: text.slice(last), font, size: sizeHalfPt }));
  }
  return runs.length > 0 ? runs : [new TextRun({ text: '', font, size: sizeHalfPt })];
}

export async function generateScreenplayDocx(project: Project): Promise<Uint8Array> {
  const font = 'Courier New';
  const sz = 24; // 12pt
  const children: Paragraph[] = [
    new Paragraph({ spacing: { before: 3200 } }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      children: [new TextRun({ text: project.title.toUpperCase(), bold: true, size: 44, font })],
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { before: 260, after: 120 },
      children: [new TextRun({ text: project.author || 'Anonymous', size: 26, font })],
    }),
    ...(project.logline
      ? [
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { before: 240 },
            children: [new TextRun({ text: project.logline, italics: true, size: 20, font, color: '555555' })],
          }),
        ]
      : []),
    new Paragraph({ children: [new PageBreak()] }),
  ];

  for (const b of project.script) {
    const text = b.text ?? '';
    switch (b.type) {
      case 'scene':
        children.push(
          new Paragraph({
            spacing: { before: 320, after: 120 },
            keepNext: true,
            children: [new TextRun({ text: text.toUpperCase(), bold: true, size: sz, font })],
          })
        );
        break;
      case 'character':
        children.push(
          new Paragraph({
            indent: { left: 3200 },
            spacing: { before: 220, after: 40 },
            keepNext: true,
            children: [new TextRun({ text: text.toUpperCase(), bold: true, size: sz, font })],
          })
        );
        break;
      case 'parenthetical':
        children.push(
          new Paragraph({
            indent: { left: 2300, right: 1600 },
            spacing: { before: 0, after: 40 },
            keepNext: true,
            children: [new TextRun({ text, size: sz, font, color: '333333' })],
          })
        );
        break;
      case 'dialogue':
        children.push(
          new Paragraph({
            indent: { left: 1600, right: 1400 },
            spacing: { before: 0, after: 120 },
            children: [new TextRun({ text, size: sz, font })],
          })
        );
        break;
      case 'transition':
        children.push(
          new Paragraph({
            alignment: AlignmentType.RIGHT,
            spacing: { before: 200, after: 140 },
            children: [new TextRun({ text: text.toUpperCase(), bold: true, size: sz, font })],
          })
        );
        break;
      case 'shot':
        children.push(
          new Paragraph({
            spacing: { before: 200, after: 100 },
            children: [new TextRun({ text: text.toUpperCase(), bold: true, size: sz, font })],
          })
        );
        break;
      case 'note':
        children.push(
          new Paragraph({
            indent: { left: 360 },
            spacing: { before: 120, after: 120 },
            border: {
              left: { color: 'EAB308', space: 8, style: BorderStyle.SINGLE, size: 16 },
            },
            children: [new TextRun({ text: `[NOTE] ${text}`, italics: true, size: 20, font, color: '666666' })],
          })
        );
        break;
      case 'action':
      default:
        children.push(
          new Paragraph({
            spacing: { before: 100, after: 120 },
            children: [new TextRun({ text, size: sz, font })],
          })
        );
        break;
    }
  }

  const doc = new Document({
    creator: project.author || 'Scenario Studio',
    title: project.title,
    sections: [{ children }],
  });
  return new Uint8Array(await (await Packer.toBlob(doc)).arrayBuffer());
}

export async function generateNovelDocx(project: Project): Promise<Uint8Array> {
  const font = 'Georgia';
  const bodySize = 23; // 11.5pt
  const children: Paragraph[] = [
    new Paragraph({ spacing: { before: 3200 } }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      children: [new TextRun({ text: project.title, bold: true, size: 56, font })],
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { before: 260 },
      children: [new TextRun({ text: project.author || '', size: 28, font, color: '555555' })],
    }),
    ...(project.logline
      ? [
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { before: 360 },
            children: [new TextRun({ text: project.logline, italics: true, size: 22, font, color: '666666' })],
          }),
        ]
      : []),
  ];

  let lastPart = '';
  for (const ch of project.chapters) {
    children.push(new Paragraph({ children: [new PageBreak()] }));
    if (ch.part && ch.part !== lastPart) {
      children.push(
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { after: 160 },
          children: [new TextRun({ text: ch.part.toUpperCase(), size: 20, font, color: '777777' })],
        })
      );
      lastPart = ch.part;
    }
    children.push(
      new Paragraph({
        heading: HeadingLevel.HEADING_1,
        spacing: { before: 200, after: 300 },
        children: [new TextRun({ text: ch.title || 'Untitled Chapter', bold: true, size: 36, font })],
      })
    );

    const contentStr = ch.content || '';
    if (isRichHtml(contentStr)) {
      const blocks = contentStr.match(/<(p|div|h1|h2|h3|blockquote|li|hr)[^>]*>[\s\S]*?<\/\1>|<hr\s*\/?>/gi) ?? [];
      if (blocks.length === 0) {
        const plain = stripHtml(contentStr);
        if (plain) {
          children.push(new Paragraph({ spacing: { after: 160, line: 340 }, children: [new TextRun({ text: plain, font, size: bodySize })] }));
        }
      } else {
        for (const blk of blocks) {
          if (/^<hr/i.test(blk)) {
            children.push(new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 220, after: 220 }, children: [new TextRun({ text: '* * *', font, size: bodySize, color: '666666' })] }));
            continue;
          }
          const tagM = blk.match(/^<(\w+)([^>]*)>/i);
          const tag = (tagM?.[1] || 'p').toLowerCase();
          const attrs = tagM?.[2] || '';
          const alignM = attrs.match(/text-align\s*:\s*(left|center|right|justify)/i);
          const alignment =
            alignM?.[1] === 'center' ? AlignmentType.CENTER
              : alignM?.[1] === 'right' ? AlignmentType.RIGHT
              : alignM?.[1] === 'left' ? AlignmentType.LEFT
              : AlignmentType.JUSTIFIED;
          const colorM = attrs.match(/color\s*:\s*#([0-9a-f]{6})/i);
          const isBold = tag === 'h1' || tag === 'h2' || tag === 'h3' || /<(b|strong)\b/i.test(blk);
          const isItalic = tag === 'blockquote' || /<(i|em)\b/i.test(blk);
          const isUnderline = /<u\b/i.test(blk);
          const isStrike = /<(s|strike)\b/i.test(blk);
          const text = stripHtml(blk);
          if (!text) continue;
          children.push(
            new Paragraph({
              heading: tag === 'h1' ? HeadingLevel.HEADING_1 : tag === 'h2' ? HeadingLevel.HEADING_2 : undefined,
              alignment,
              indent: tag === 'blockquote' ? { left: 640, right: 480 } : tag === 'p' ? { firstLine: 360 } : undefined,
              spacing: { before: tag.startsWith('h') ? 220 : 0, after: 150, line: 340 },
              border: tag === 'blockquote' ? { left: { color: '999999', space: 10, style: BorderStyle.SINGLE, size: 12 } } : undefined,
              children: [
                new TextRun({
                  text,
                  font,
                  size: tag === 'h1' ? 32 : tag === 'h2' ? 28 : bodySize,
                  bold: isBold,
                  italics: isItalic,
                  underline: isUnderline ? {} : undefined,
                  strike: isStrike,
                  color: colorM ? colorM[1].toUpperCase() : undefined,
                }),
              ],
            })
          );
        }
      }
      continue;
    }

    const blocks = contentStr.split(/\n{2,}/);
    for (const raw of blocks) {
      const b = raw.trim();
      if (!b) continue;
      if (b === '***' || b === '---') {
        children.push(
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { before: 240, after: 240 },
            children: [new TextRun({ text: '* * *', size: bodySize, font, color: '666666' })],
          })
        );
      } else if (b.startsWith('## ')) {
        children.push(
          new Paragraph({
            heading: HeadingLevel.HEADING_2,
            spacing: { before: 260, after: 120 },
            children: parseInlineRuns(b.slice(3), font, 28),
          })
        );
      } else if (b.startsWith('# ')) {
        children.push(
          new Paragraph({
            heading: HeadingLevel.HEADING_1,
            spacing: { before: 260, after: 140 },
            children: parseInlineRuns(b.slice(2), font, 32),
          })
        );
      } else if (b.startsWith('> ')) {
        children.push(
          new Paragraph({
            indent: { left: 640, right: 480 },
            spacing: { before: 140, after: 140 },
            border: {
              left: { color: '999999', space: 10, style: BorderStyle.SINGLE, size: 12 },
            },
            children: parseInlineRuns(b.slice(2).replace(/\n> ?/g, ' '), font, bodySize),
          })
        );
      } else {
        children.push(
          new Paragraph({
            alignment: AlignmentType.JUSTIFIED,
            indent: { firstLine: 400 },
            spacing: { after: 160, line: 340 },
            children: parseInlineRuns(b.replace(/\n/g, ' '), font, bodySize),
          })
        );
      }
    }
  }

  const doc = new Document({
    creator: project.author || 'Scenario Studio',
    title: project.title,
    sections: [{ children }],
  });
  return new Uint8Array(await (await Packer.toBlob(doc)).arrayBuffer());
}

export async function generateBibleDocx(project: Project): Promise<Uint8Array> {
  const font = 'Calibri';
  const children: Paragraph[] = [
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { before: 1800, after: 200 },
      children: [new TextRun({ text: `${project.title} — Story Bible`, bold: true, size: 48, font })],
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 240 },
      children: [new TextRun({ text: project.author || '', size: 24, font, color: '555555' })],
    }),
    ...(project.logline
      ? [
          new Paragraph({
            alignment: AlignmentType.CENTER,
            children: [new TextRun({ text: project.logline, italics: true, size: 22, font, color: '666666' })],
          }),
        ]
      : []),
  ];

  const categories: ('world' | 'character' | 'location' | 'item' | 'lore')[] = [
    'world',
    'character',
    'location',
    'item',
    'lore',
  ];

  for (const cat of categories) {
    const items = project.sheets.filter((s) => s.category === cat);
    if (items.length === 0) continue;
    children.push(new Paragraph({ children: [new PageBreak()] }));
    children.push(
      new Paragraph({
        heading: HeadingLevel.HEADING_1,
        spacing: { after: 240 },
        children: [new TextRun({ text: cat.toUpperCase(), bold: true, size: 36, font, color: 'B47A14' })],
      })
    );
    for (const s of items) {
      children.push(
        new Paragraph({
          heading: HeadingLevel.HEADING_2,
          spacing: { before: 220, after: 60 },
          children: [new TextRun({ text: s.name, bold: true, size: 28, font })],
        })
      );
      if (s.subtitle) {
        children.push(
          new Paragraph({
            spacing: { after: 80 },
            children: [new TextRun({ text: s.subtitle, italics: true, size: 22, font, color: '666666' })],
          })
        );
      }
      if (s.summary) {
        children.push(
          new Paragraph({
            spacing: { after: 120 },
            children: [new TextRun({ text: s.summary, size: 22, font })],
          })
        );
      }
      for (const [k, v] of Object.entries(s.fields)) {
        if (!v?.trim()) continue;
        children.push(
          new Paragraph({
            spacing: { after: 60 },
            children: [
              new TextRun({ text: `${k}: `, bold: true, size: 20, font }),
              new TextRun({ text: v, size: 20, font }),
            ],
          })
        );
      }
      for (const cf of s.customFields) {
        if (!cf.key.trim() && !cf.value.trim()) continue;
        children.push(
          new Paragraph({
            spacing: { after: 60 },
            children: [
              new TextRun({ text: `${cf.key}: `, bold: true, size: 20, font }),
              new TextRun({ text: cf.value, size: 20, font }),
            ],
          })
        );
      }
    }
  }

  const doc = new Document({
    creator: project.author || 'Scenario Studio',
    title: `${project.title} — Story Bible`,
    sections: [{ children }],
  });
  return new Uint8Array(await (await Packer.toBlob(doc)).arrayBuffer());
}
