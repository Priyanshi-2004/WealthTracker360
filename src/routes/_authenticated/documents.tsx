import { createFileRoute } from "@tanstack/react-router";
import { useState, useMemo, useRef } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { FolderLock, Plus, Trash2, Search, Download, Upload, File, FileText, Image, FolderOpen } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "sonner";
import { motion } from "framer-motion";
import { format, parseISO } from "date-fns";

export const Route = createFileRoute("/_authenticated/documents")({
  head: () => ({ meta: [{ title: "Documents — WealthTracker 360" }, { name: "robots", content: "noindex" }] }),
  component: DocumentsPage,
});

const FOLDERS = [
  { value: "aadhaar", label: "Aadhaar", icon: "🪪" },
  { value: "pan", label: "PAN Card", icon: "🪪" },
  { value: "insurance", label: "Insurance", icon: "🛡️" },
  { value: "property", label: "Properties", icon: "🏠" },
  { value: "loans", label: "Loans", icon: "🏦" },
  { value: "fd_certificates", label: "FD Certificates", icon: "📜" },
  { value: "family", label: "Family Documents", icon: "👨‍👩‍👦" },
  { value: "investments", label: "Investments", icon: "📈" },
  { value: "other", label: "Other", icon: "📁" },
] as const;

const uploadSchema = z.object({
  name: z.string().min(1, "Name is required").max(200),
  folder: z.string().min(1, "Folder is required"),
  tags: z.string().optional(),
});

type UploadFormValues = z.infer<typeof uploadSchema>;

async function fetchDocuments() {
  const { data, error } = await supabase.from("documents").select("*").order("created_at", { ascending: false });
  if (error) throw error;
  return data ?? [];
}

type Doc = Awaited<ReturnType<typeof fetchDocuments>>[number];

function getFileIcon(mimeType: string | null) {
  if (!mimeType) return <File className="h-8 w-8 text-muted-foreground" />;
  if (mimeType.startsWith("image/")) return <Image className="h-8 w-8 text-blue-500" />;
  if (mimeType === "application/pdf") return <FileText className="h-8 w-8 text-red-500" />;
  return <File className="h-8 w-8 text-muted-foreground" />;
}

function formatBytes(bytes: number | null) {
  if (!bytes) return "";
  if (bytes < 1024) return `${bytes}B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)}KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)}MB`;
}

function DocumentsPage() {
  const qc = useQueryClient();
  const { data: documents = [], isLoading } = useQuery({ queryKey: ["documents"], queryFn: fetchDocuments });
  const [open, setOpen] = useState(false);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [filterFolder, setFilterFolder] = useState("all");
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);

  const form = useForm<UploadFormValues>({ resolver: zodResolver(uploadSchema) });

  const uploadDoc = async (values: UploadFormValues) => {
    if (!selectedFile) return toast.error("Please select a file");
    setUploading(true);
    try {
      const { data: u } = await supabase.auth.getUser();
      const ext = selectedFile.name.split(".").pop();
      const path = `${u.user!.id}/${Date.now()}.${ext}`;

      const { error: storageError } = await supabase.storage.from("documents").upload(path, selectedFile);
      if (storageError) throw storageError;

      const tags = values.tags ? values.tags.split(",").map((t) => t.trim()).filter(Boolean) : [];

      const { error } = await supabase.from("documents").insert({
        owner_id: u.user!.id,
        name: values.name,
        folder: values.folder,
        file_path: path,
        mime_type: selectedFile.type || null,
        size_bytes: selectedFile.size,
        tags,
      });
      if (error) throw error;

      qc.invalidateQueries({ queryKey: ["documents"] });
      toast.success("Document uploaded");
      setOpen(false); form.reset(); setSelectedFile(null);
    } catch (e: any) {
      toast.error(e.message ?? "Upload failed");
    } finally {
      setUploading(false);
    }
  };

  const remove = useMutation({
    mutationFn: async (doc: Doc) => {
      // Delete from storage
      await supabase.storage.from("documents").remove([doc.file_path]);
      // Delete record
      const { error } = await supabase.from("documents").delete().eq("id", doc.id);
      if (error) throw error;
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["documents"] }); toast.success("Document deleted"); setDeleteId(null); },
    onError: (e: Error) => toast.error(e.message),
  });

  const downloadDoc = async (doc: Doc) => {
    const { data, error } = await supabase.storage.from("documents").download(doc.file_path);
    if (error) return toast.error(error.message);
    const url = URL.createObjectURL(data);
    const a = document.createElement("a"); a.href = url; a.download = doc.name; a.click();
    URL.revokeObjectURL(url);
  };

  const filtered = useMemo(() => {
    let list = documents;
    if (filterFolder !== "all") list = list.filter((d) => d.folder === filterFolder);
    if (search) {
      const q = search.toLowerCase();
      list = list.filter((d) =>
        d.name.toLowerCase().includes(q) ||
        (d.tags ?? []).some((t) => t.toLowerCase().includes(q))
      );
    }
    return list;
  }, [documents, search, filterFolder]);

  const byFolder = FOLDERS.map((f) => ({
    ...f,
    count: documents.filter((d) => d.folder === f.value).length,
  }));

  if (isLoading) return (
    <div className="mx-auto max-w-7xl space-y-4 p-4 sm:p-6">
      <Skeleton className="h-10 w-48" />
      <div className="grid gap-4 sm:grid-cols-3">{[1,2,3].map(n => <Skeleton key={n} className="h-28" />)}</div>
    </div>
  );

  return (
    <div className="mx-auto max-w-7xl space-y-6 p-4 sm:p-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-semibold flex items-center gap-2">
            <FolderLock className="h-7 w-7 text-emerald" /> Document Vault
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">Secure storage for all your important documents.</p>
        </div>
        <Button size="sm" onClick={() => setOpen(true)} className="bg-emerald text-emerald-foreground hover:bg-emerald/90">
          <Upload className="mr-1.5 h-4 w-4" /> Upload Document
        </Button>
      </div>

      {/* Folder grid */}
      <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {byFolder.map((f, i) => (
          <motion.button key={f.value} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.03 }}
            onClick={() => setFilterFolder(filterFolder === f.value ? "all" : f.value)}
            className={`glass-card flex items-center gap-3 p-4 text-left transition hover:ring-1 hover:ring-emerald/40 ${filterFolder === f.value ? "ring-1 ring-emerald" : ""}`}>
            <span className="text-2xl">{f.icon}</span>
            <div>
              <div className="text-sm font-medium">{f.label}</div>
              <div className="text-xs text-muted-foreground">{f.count} file{f.count !== 1 ? "s" : ""}</div>
            </div>
          </motion.button>
        ))}
      </div>

      <div className="flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-48">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input placeholder="Search by name or tag…" className="pl-9" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <Select value={filterFolder} onValueChange={setFilterFolder}>
          <SelectTrigger className="w-44"><SelectValue placeholder="All Folders" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Folders</SelectItem>
            {FOLDERS.map((f) => <SelectItem key={f.value} value={f.value}>{f.icon} {f.label}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>

      {filtered.length === 0 ? (
        <div className="glass-card flex flex-col items-center justify-center gap-4 py-20 text-muted-foreground">
          <FolderOpen className="h-12 w-12 opacity-20" />
          <p className="text-sm">{documents.length === 0 ? "No documents uploaded yet." : "No results."}</p>
          {documents.length === 0 && (
            <Button size="sm" onClick={() => setOpen(true)} className="bg-emerald text-emerald-foreground hover:bg-emerald/90">
              <Upload className="mr-1.5 h-4 w-4" /> Upload First Document
            </Button>
          )}
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {filtered.map((doc, i) => {
            const folderInfo = FOLDERS.find((f) => f.value === doc.folder);
            return (
              <motion.div key={doc.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.03 }}
                className="glass-card flex flex-col gap-3 p-4">
                <div className="flex items-start justify-between">
                  {getFileIcon(doc.mime_type)}
                  <div className="flex gap-1">
                    <Button variant="ghost" size="icon" onClick={() => downloadDoc(doc)} className="h-7 w-7" title="Download">
                      <Download className="h-3.5 w-3.5" />
                    </Button>
                    <Button variant="ghost" size="icon" onClick={() => setDeleteId(doc.id)} className="h-7 w-7 text-destructive hover:text-destructive" title="Delete">
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
                <div>
                  <div className="line-clamp-2 text-sm font-medium">{doc.name}</div>
                  <div className="mt-1 flex flex-wrap items-center gap-1">
                    {folderInfo && <Badge variant="secondary" className="text-xs">{folderInfo.icon} {folderInfo.label}</Badge>}
                    {doc.size_bytes && <span className="text-xs text-muted-foreground">{formatBytes(doc.size_bytes)}</span>}
                  </div>
                  {(doc.tags ?? []).length > 0 && (
                    <div className="mt-1.5 flex flex-wrap gap-1">
                      {(doc.tags ?? []).map((tag) => (
                        <span key={tag} className="rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">{tag}</span>
                      ))}
                    </div>
                  )}
                  <div className="mt-2 text-xs text-muted-foreground">{format(parseISO(doc.created_at), "d MMM yyyy")}</div>
                </div>
              </motion.div>
            );
          })}
        </div>
      )}

      {/* Upload Dialog */}
      <Dialog open={open} onOpenChange={(v) => { setOpen(v); if (!v) { form.reset(); setSelectedFile(null); } }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader><DialogTitle>Upload Document</DialogTitle></DialogHeader>
          <form onSubmit={form.handleSubmit(uploadDoc)} className="space-y-4">
            <div>
              <Label>File *</Label>
              <input
                type="file"
                ref={fileRef}
                className="mt-1.5 block w-full text-sm text-muted-foreground file:mr-4 file:rounded-lg file:border-0 file:bg-emerald/15 file:px-4 file:py-2 file:text-sm file:font-medium file:text-emerald hover:file:bg-emerald/25"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) {
                    setSelectedFile(f);
                    if (!form.getValues("name")) form.setValue("name", f.name.replace(/\.[^/.]+$/, ""));
                  }
                }}
                accept=".pdf,.jpg,.jpeg,.png,.doc,.docx,.xls,.xlsx"
              />
            </div>
            <div>
              <Label>Document Name *</Label>
              <Input {...form.register("name")} className="mt-1.5" />
              {form.formState.errors.name && <p className="mt-1 text-xs text-destructive">{form.formState.errors.name.message}</p>}
            </div>
            <div>
              <Label>Folder *</Label>
              <Select value={form.watch("folder") ?? ""} onValueChange={(v) => form.setValue("folder", v)}>
                <SelectTrigger className="mt-1.5"><SelectValue placeholder="Select folder…" /></SelectTrigger>
                <SelectContent>{FOLDERS.map((f) => <SelectItem key={f.value} value={f.value}>{f.icon} {f.label}</SelectItem>)}</SelectContent>
              </Select>
              {form.formState.errors.folder && <p className="mt-1 text-xs text-destructive">{form.formState.errors.folder.message}</p>}
            </div>
            <div>
              <Label>Tags (comma separated)</Label>
              <Input {...form.register("tags")} placeholder="e.g. 2024, tax, important" className="mt-1.5" />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => { setOpen(false); form.reset(); setSelectedFile(null); }}>Cancel</Button>
              <Button type="submit" disabled={uploading || !selectedFile} className="bg-emerald text-emerald-foreground hover:bg-emerald/90">
                {uploading ? "Uploading…" : "Upload"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!deleteId} onOpenChange={(v) => !v && setDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader><AlertDialogTitle>Delete Document?</AlertDialogTitle><AlertDialogDescription>This will permanently delete the file. This cannot be undone.</AlertDialogDescription></AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => { const doc = documents.find(d => d.id === deleteId); if (doc) remove.mutate(doc); }}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90">Delete</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
