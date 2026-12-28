import Editor from "@monaco-editor/react"
export default function MonacoEditor({ code, setCode, language="javascript" }) {
  return (
    <Editor
      height="70vh"
      language={language}
      theme="vs-dark"
      value={code}
      onChange={(v) => setCode(v)}
      options={{
        fontSize: 14,
        minimap: { enabled: false },
        wordWrap: "on",
        automaticLayout: true,
      }}
    />
  )
}
