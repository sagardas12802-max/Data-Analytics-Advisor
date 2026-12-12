import React, { useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  FileText,
  Loader2,
  Send,
  UploadCloud,
} from 'lucide-react';
import { analyzeDocumentFile, askDocumentQuestion } from '../services/geminiService';
import { DocQaMessage, DocumentAnalysisResult } from '../types/analytics';
import { formatFileSize } from '../utils/dataProfiler';

const EXTENSION_MIME_MAP: Record<string, string> = {
  '.pdf': 'application/pdf',
  '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  '.pptx': 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
};

function resolveDocMimeType(file: File): string | null {
  const lower = file.name.toLowerCase();
  for (const [ext, mime] of Object.entries(EXTENSION_MIME_MAP)) {
    if (lower.endsWith(ext)) return mime;
  }
  if (Object.values(EXTENSION_MIME_MAP).includes(file.type)) {
    return file.type;
  }
  return null;
}

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const commaIdx = result.indexOf(',');
      resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
    };
    reader.onerror = () => reject(new Error('Failed to read file bytes.'));
    reader.readAsDataURL(file);
  });
}

export const DocumentAnalyzerView: React.FC = () => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);

  const [uploadedDoc, setUploadedDoc] = useState<{
    fileName: string;
    mimeType: string;
    sizeBytes: number;
    dataBase64: string;
  } | null>(null);

  const [analysis, setAnalysis] = useState<DocumentAnalysisResult | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [qaMessages, setQaMessages] = useState<DocQaMessage[]>([]);
  const [questionInput, setQuestionInput] = useState('');
  const [isAsking, setIsAsking] = useState(false);
  const [qaError, setQaError] = useState<string | null>(null);

  const handleSelectedFile = async (file: File) => {
    const mimeType = resolveDocMimeType(file);
    if (!mimeType) {
      setError(
        `Unsupported file "${file.name}". Please upload a .pdf, .docx, .xlsx, or .pptx file.`
      );
      return;
    }
    if (file.size === 0) {
      setError('The selected file is empty.');
      return;
    }
    if (file.size > 22 * 1024 * 1024) {
      setError('File exceeds the 22 MB upload limit.');
      return;
    }

    setError(null);
    setQaError(null);
    setQaMessages([]);
    setAnalysis(null);
    setIsAnalyzing(true);

    try {
      const dataBase64 = await fileToBase64(file);
      setUploadedDoc({
        fileName: file.name,
        mimeType,
        sizeBytes: file.size,
        dataBase64,
      });

      const result = await analyzeDocumentFile({
        fileName: file.name,
        mimeType,
        dataBase64,
      });
      setAnalysis(result);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to analyze document right now.'
      );
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleAsk = async (questionText: string) => {
    const trimmed = questionText.trim();
    if (!trimmed || !uploadedDoc || isAsking) return;

    setQaError(null);
    const nextHistory: DocQaMessage[] = [...qaMessages, { role: 'user', text: trimmed }];
    setQaMessages(nextHistory);
    setQuestionInput('');
    setIsAsking(true);

    try {
      const res = await askDocumentQuestion({
        fileName: uploadedDoc.fileName,
        mimeType: uploadedDoc.mimeType,
        dataBase64: uploadedDoc.dataBase64,
        question: trimmed,
        history: qaMessages,
      });
      setQaMessages([
        ...nextHistory,
        {
          role: 'assistant',
          text: res.answer,
          citations: res.citations,
        },
      ]);
    } catch (err) {
      setQaError(err instanceof Error ? err.message : 'Unable to answer that question.');
    } finally {
      setIsAsking(false);
    }
  };

  return (
    <div className="space-y-6">
      <input
        ref={fileInputRef}
        type="file"
        accept=".pdf,.docx,.xlsx,.pptx"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void handleSelectedFile(f);
          e.target.value = '';
        }}
        className="sr-only"
        aria-label="Upload PDF, Word, Excel, or PowerPoint file"
      />

      {/* Header + Upload Dropzone */}
      <section className="bg-white border border-slate-200 rounded-xl p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Analyze Reports, Decks &amp; Documents
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Upload a <span className="font-mono text-xs text-slate-800">.pdf</span>,{' '}
              <span className="font-mono text-xs text-slate-800">.docx</span>,{' '}
              <span className="font-mono text-xs text-slate-800">.xlsx</span>, or{' '}
              <span className="font-mono text-xs text-slate-800">.pptx</span> file to extract key
              points, structured facts, and ask grounded questions.
            </p>
          </div>

          {uploadedDoc && (
            <button
              type="button"
              disabled={isAnalyzing}
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <UploadCloud className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Upload Different File</span>
            </button>
          )}
        </div>

        {!uploadedDoc && (
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={(e) => {
              e.preventDefault();
              setIsDragging(false);
            }}
            onDrop={(e) => {
              e.preventDefault();
              setIsDragging(false);
              const f = e.dataTransfer.files?.[0];
              if (f) void handleSelectedFile(f);
            }}
            className={`mt-5 rounded-xl border-2 border-dashed p-8 text-center transition-colors ${
              isDragging
                ? 'border-emerald-600 bg-emerald-50/30'
                : 'border-slate-300 bg-slate-50/50 hover:border-slate-400'
            }`}
          >
            <FileText className="w-8 h-8 text-slate-700 mx-auto" aria-hidden="true" />
            <div className="mt-3 text-sm font-semibold text-slate-900">
              Drop your PDF, Word, Excel, or PowerPoint file here
            </div>
            <p className="mt-1 text-xs text-slate-500">Maximum size 22 MB</p>
            <button
              type="button"
              disabled={isAnalyzing}
              onClick={() => fileInputRef.current?.click()}
              className="mt-4 inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors"
            >
              Choose Document
            </button>
          </div>
        )}

        {uploadedDoc && (
          <div className="mt-4 pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
            <div className="flex items-center gap-2 min-w-0">
              <FileText className="w-4 h-4 text-emerald-700 shrink-0" aria-hidden="true" />
              <span className="font-mono font-semibold text-slate-900 truncate">
                {uploadedDoc.fileName}
              </span>
              <span className="text-slate-400">·</span>
              <span className="tabular-nums">{formatFileSize(uploadedDoc.sizeBytes)}</span>
            </div>
            {analysis && (
              <span className="text-emerald-700 font-medium tabular-nums">
                {analysis.documentTypeLabel} · Analyzed in{' '}
                {(analysis.analysisDurationMs / 1000).toFixed(1)}s
              </span>
            )}
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="mt-4 rounded-xl bg-red-50 border border-red-200 px-4 py-3 flex items-start justify-between gap-3 text-xs sm:text-sm text-red-800"
          >
            <div className="flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 text-red-700 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{error}</span>
            </div>
            <button
              type="button"
              onClick={() => setError(null)}
              className="text-xs font-medium text-red-700 hover:text-red-900 shrink-0"
            >
              Dismiss
            </button>
          </div>
        )}
      </section>

      {/* Loading State */}
      {isAnalyzing && (
        <div
          aria-busy="true"
          className="bg-white border border-slate-200 rounded-xl p-8 flex items-center gap-3.5"
        >
          <Loader2 className="w-5 h-5 text-emerald-600 animate-spin shrink-0" aria-hidden="true" />
          <div>
            <div className="text-sm font-semibold text-slate-900">
              Reading and extracting insights from {uploadedDoc?.fileName}...
            </div>
            <div className="text-xs text-slate-500 mt-0.5">
              Summarizing key findings and structured metrics.
            </div>
          </div>
        </div>
      )}

      {/* Analysis Results + Grounded Q&A */}
      {analysis && !isAnalyzing && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left 7 Cols: Summary, Key Points & Extracted Structured Data */}
          <div className="lg:col-span-7 space-y-6">
            <section className="bg-white border border-slate-200 rounded-xl p-6">
              <h3 className="text-sm font-bold text-slate-900">Document Overview</h3>
              <p className="mt-2 text-sm text-slate-700 leading-relaxed">
                {analysis.documentOverview}
              </p>

              <h4 className="mt-5 text-xs font-semibold text-slate-500">Key Points</h4>
              <ul className="mt-2.5 space-y-2">
                {analysis.keyPoints.map((pt, idx) => (
                  <li key={idx} className="flex items-start gap-2.5 text-sm text-slate-800">
                    <CheckCircle2
                      className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5"
                      aria-hidden="true"
                    />
                    <span className="leading-relaxed">{pt}</span>
                  </li>
                ))}
              </ul>
            </section>

            <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="px-6 py-4 border-b border-slate-200">
                <h3 className="text-sm font-bold text-slate-900">
                  Extracted Structured Data ({analysis.extractedData.length})
                </h3>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                    <tr>
                      <th className="py-2.5 px-4">Item / Metric</th>
                      <th className="py-2.5 px-4">Extracted Value</th>
                      <th className="py-2.5 px-4">Source / Context</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {analysis.extractedData.map((row, idx) => (
                      <tr key={idx} className="hover:bg-slate-50/75">
                        <td className="py-2.5 px-4 font-semibold text-slate-900 align-top">
                          {row.label}
                        </td>
                        <td className="py-2.5 px-4 font-mono text-slate-800 align-top">
                          {row.value}
                        </td>
                        <td className="py-2.5 px-4 text-slate-600 align-top">{row.context}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          </div>

          {/* Right 5 Cols: Interactive Grounded Q&A */}
          <section className="lg:col-span-5 bg-white border border-slate-200 rounded-xl flex flex-col overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200">
              <h3 className="text-sm font-bold text-slate-900">Ask Questions About This File</h3>
              <p className="mt-0.5 text-xs text-slate-500">
                Answers are grounded strictly in the uploaded document.
              </p>
            </div>

            {/* Suggested Prompts */}
            {qaMessages.length === 0 && analysis.recommendedQuestions.length > 0 && (
              <div className="p-4 border-b border-slate-100 bg-slate-50/60 space-y-2">
                <div className="text-[11px] font-semibold text-slate-500">
                  Suggested Questions
                </div>
                {analysis.recommendedQuestions.map((q, idx) => (
                  <button
                    key={idx}
                    type="button"
                    disabled={isAsking}
                    onClick={() => void handleAsk(q)}
                    className="w-full text-left px-3 py-2 text-xs text-slate-700 bg-white hover:bg-slate-100 border border-slate-200 rounded-lg transition-colors"
                  >
                    {q}
                  </button>
                ))}
              </div>
            )}

            {/* Q&A Transcript */}
            <div className="p-4 space-y-3 max-h-[380px] overflow-y-auto flex-1">
              {qaMessages.length === 0 ? (
                <div className="py-6 text-center text-xs text-slate-400">
                  Select a suggested question above or ask your own below.
                </div>
              ) : (
                qaMessages.map((msg, idx) => (
                  <div
                    key={idx}
                    className={`rounded-xl p-3.5 text-xs leading-relaxed ${
                      msg.role === 'user'
                        ? 'bg-slate-900 text-white ml-6'
                        : 'bg-slate-50 border border-slate-200 text-slate-800 mr-4'
                    }`}
                  >
                    <p className="whitespace-pre-wrap">{msg.text}</p>
                    {msg.citations && msg.citations.length > 0 && (
                      <div className="mt-2 pt-2 border-t border-slate-200/80 text-[11px] text-slate-500">
                        <span className="font-semibold text-slate-700">Sources: </span>
                        {msg.citations.join(' · ')}
                      </div>
                    )}
                  </div>
                ))
              )}

              {isAsking && (
                <div className="flex items-center gap-2 text-xs text-slate-500 px-2">
                  <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                  <span>Checking document...</span>
                </div>
              )}

              {qaError && (
                <div className="rounded-lg bg-red-50 border border-red-200 p-2.5 text-xs text-red-700">
                  {qaError}
                </div>
              )}
            </div>

            {/* Question Input */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void handleAsk(questionInput);
              }}
              className="p-3 border-t border-slate-200 bg-slate-50 flex items-center gap-2"
            >
              <input
                type="text"
                value={questionInput}
                onChange={(e) => setQuestionInput(e.target.value)}
                placeholder="Ask a question about this file..."
                disabled={isAsking}
                aria-label="Ask a question about the uploaded file"
                className="flex-1 px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-slate-900"
              />
              <button
                type="submit"
                disabled={isAsking || !questionInput.trim()}
                aria-label="Send question"
                className="p-2 bg-slate-900 hover:bg-slate-800 disabled:opacity-40 text-white rounded-lg transition-colors shrink-0"
              >
                <Send className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </form>
          </section>
        </div>
      )}
    </div>
  );
};
