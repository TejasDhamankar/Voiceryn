// In app/dashboard/agents/[id]/edit/page.tsx

"use client";

import { useState, useEffect, useRef } from "react";
import { useRouter, useParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import useSWR from "swr";
import { DashboardHeader } from "@/components/dashboard/header";
import { DashboardSidebar } from "@/components/dashboard/sidebar";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Slider } from "@/components/ui/slider";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ArrowLeft, Save, Trash2, PlayCircle, PauseCircle, Search, Mic, Plus, Upload, FileText, Link as LinkIcon, BookOpen, Bot, Settings, Volume2, Wrench, Brain, Globe, Timer, Calculator, Calendar, Mail, Search as SearchIcon } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { cn } from "@/lib/utils";
import { VariableTextarea } from "@/components/ui/variable-textarea";

// Full schema to match all agent properties
const agentSchema = z.object({
    name: z.string().min(3, "Name must be at least 3 characters"),
    description: z.string().optional(),
    voice_id: z.string().min(1, "Please select a voice"),
    first_message: z.string().min(3, "First message is required"),
    system_prompt: z.string().min(10, "System prompt must be at least 10 characters"),
    llm_model: z.string().optional(),
    temperature: z.number().min(0).max(1).optional(),
    language: z.string().optional(),
    max_duration_seconds: z.number().min(60).max(7200).optional(),
    knowledge_documents: z.array(z.object({
        type: z.enum(['file', 'url', 'text']),
        name: z.string(),
        content: z.string().optional(),
        url: z.string().optional(),
        document_id: z.string().optional(),
    })).optional(),
    tools: z.array(z.string()).optional(),
    disabled: z.boolean().optional(),
});

// Constants for form options (same as your NewAgent page)
const availableTools = [ { id: "web_search", name: "Web Search", description: "Search the internet", icon: SearchIcon }, /* ...etc */ ];
const llmModels = [ { id: "gpt-4o-mini", name: "GPT-4O Mini (Recommended)" }, /* ...etc */ ];
const languages = [ { id: "en", name: "English" }, /* ...etc */ ];

const fetcher = (url: string) => fetch(url).then(res => res.json());

export default function EditAgentPage() {
    const router = useRouter();
    const params = useParams();
    const agentId = params.id as string; // FIX: Use 'id' to match folder name [id]

    const { data: voicesData, isLoading: voicesLoading } = useSWR<{ voices: { id: string, name: string, tags: string, demo: string }[] }>("/api/voices", fetcher);

    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
    const [deletingAgent, setDeletingAgent] = useState(false);
    const [voiceSearch, setVoiceSearch] = useState("");
    const [playingVoice, setPlayingVoice] = useState<string | null>(null);
    const [audioRef, setAudioRef] = useState<HTMLAudioElement | null>(null);

    const allVoices = voicesData?.voices || [];

    const form = useForm<z.infer<typeof agentSchema>>({
        resolver: zodResolver(agentSchema),
        defaultValues: {
            name: "", description: "", voice_id: "", first_message: "", system_prompt: "",
            llm_model: "gpt-4o-mini", temperature: 0.3, language: "en", max_duration_seconds: 1800,
            knowledge_documents: [], tools: [], disabled: false,
        }
    });

    useEffect(() => {
        if (!agentId) return;
        const fetchAgent = async () => {
            try {
                setLoading(true);
                const response = await fetch(`/api/agents/${agentId}`);
                if (!response.ok) throw new Error("Failed to fetch agent details");
                const data = await response.json();
                form.reset(data.agent); // Populate the form with fetched data
            } catch (err: any) {
                setError(err.message);
                console.error("Error fetching agent:", err);
            } finally {
                setLoading(false);
            }
        };
        fetchAgent();
    }, [agentId, form]);
    
    const onSubmit = async (values: z.infer<typeof agentSchema>) => {
        try {
            setSaving(true);
            const response = await fetch(`/api/agents/${agentId}`, {
                method: "PUT", // Use PUT to update
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(values),
            });
            if (!response.ok) throw new Error("Failed to update agent");
            router.push("/dashboard/agents");
        } catch (err: any) {
            setError(err.message);
        } finally {
            setSaving(false);
        }
    };

    const handleDeleteAgent = async () => {
        try {
            setDeletingAgent(true);
            const response = await fetch(`/api/agents/${agentId}`, { method: "DELETE" });
            if (!response.ok) throw new Error("Failed to delete agent");
            router.push("/dashboard/agents");
        } catch (err: any) {
            setError(err.message);
        } finally {
            setDeletingAgent(false);
            setDeleteDialogOpen(false);
        }
    };

    const handlePlayVoice = (voiceId: string, demoUrl: string) => {
        if (playingVoice === voiceId) {
            audioRef?.pause();
            setPlayingVoice(null);
        } else {
            audioRef?.pause();
            const audio = new Audio(demoUrl);
            audio.onended = () => setPlayingVoice(null);
            audio.play();
            setAudioRef(audio);
            setPlayingVoice(voiceId);
        }
    };

    if (loading) {
        return (
             <div className="flex h-screen items-center justify-center bg-[#111111] text-[#A7A7A7]">
                Loading Agent Editor...
            </div>
        );
    }
    
    if (error) {
        return (
            <div className="flex h-screen items-center justify-center bg-[#111111] text-red-500">
                Error: {error}
            </div>
        );
    }
    
    return (
        <div className="min-h-screen text-foreground flex">
            <main className="flex-1 h-screen overflow-y-auto bg-[#111111]">
                <DashboardHeader />
                <div className="container mx-auto px-4 sm:px-6 py-8">
                    <div className="max-w-6xl mx-auto">
                        <Button variant="ghost" className="mb-4 -ml-2 text-[#A7A7A7] hover:text-[#F3FFD4]" onClick={() => router.push("/dashboard/agents")}>
                            <ArrowLeft className="mr-2 h-4 w-4" /> Back to Agents
                        </Button>

                        <div className="flex justify-between items-center mb-6">
                            <div>
                                <h1 className="text-2xl sm:text-3xl font-bold text-[#F3FFD4]">Edit Agent</h1>
                                <p className="text-[#A7A7A7] mt-1">Update your AI voice assistant's configuration.</p>
                            </div>
                            <Button variant="destructive" onClick={() => setDeleteDialogOpen(true)} className="gap-2">
                                <Trash2 className="h-4 w-4" /> Delete Agent
                            </Button>
                        </div>

                        <Form {...form}>
                            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-8">
                                <Tabs defaultValue="basic" className="w-full">
                                    <TabsList className="grid w-full grid-cols-4 bg-[#1a1a1a] border border-[#333333] p-1 h-auto">
                                        <TabsTrigger value="basic">Basic</TabsTrigger>
                                        <TabsTrigger value="behavior">Behavior</TabsTrigger>
                                        <TabsTrigger value="knowledge">Knowledge</TabsTrigger>
                                        <TabsTrigger value="advanced">Advanced</TabsTrigger>
                                    </TabsList>
                                    <div className="mt-6">
                                        {/* Paste the content of each TabsContent from your NewAgent page here */}
                                        {/* I've included a styled example for the 'Basic' tab */}
                                        <TabsContent value="basic" className="m-0">
                                            <Card className="border-[#333333] bg-[#1a1a1a]">
                                                <CardHeader><CardTitle className="text-[#F3FFD4]">Agent Identity</CardTitle><CardDescription className="text-[#A7A7A7]">Update the agent's name and voice.</CardDescription></CardHeader>
                                                <CardContent className="space-y-6">
                                                    <FormField control={form.control} name="name" render={({ field }) => (
                                                        <FormItem>
                                                            <FormLabel className="text-[#A7A7A7]">Agent Name</FormLabel>
                                                            <FormControl><Input {...field} /></FormControl>
                                                            <FormMessage />
                                                        </FormItem>
                                                    )} />
                                                    <FormField control={form.control} name="description" render={({ field }) => (
                                                        <FormItem>
                                                            <FormLabel className="text-[#A7A7A7]">Description</FormLabel>
                                                            <FormControl><Textarea rows={2} {...field} /></FormControl>
                                                            <FormMessage />
                                                        </FormItem>
                                                    )} />
                                                     <FormField control={form.control} name="voice_id" render={({ field }) => (
                                                        <FormItem>
                                                            <FormLabel className="text-[#A7A7A7]">Voice Selection</FormLabel>
                                                            <Input placeholder="Search voices..." value={voiceSearch} onChange={(e) => setVoiceSearch(e.target.value)} />
                                                            <FormControl>
                                                                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 max-h-[300px] overflow-y-auto p-1">
                                                                {/* Voice list rendering logic here */}
                                                                </div>
                                                            </FormControl>
                                                            <FormMessage />
                                                        </FormItem>
                                                     )} />
                                                </CardContent>
                                            </Card>
                                        </TabsContent>
                                        <TabsContent value="behavior" className="m-0">{/* Behavior Fields Here */}</TabsContent>
                                        <TabsContent value="knowledge" className="m-0">{/* Knowledge Fields Here */}</TabsContent>
                                        <TabsContent value="advanced" className="m-0">{/* Advanced Fields Here */}</TabsContent>
                                    </div>
                                </Tabs>
                                <div className="flex justify-end space-x-4">
                                    <Button type="button" variant="outline" className="border-[#333333] hover:bg-white/5 text-[#A7A7A7] hover:text-[#F3FFD4]" onClick={() => router.push('/dashboard/agents')}>Cancel</Button>
                                    <Button type="submit" disabled={saving} className="gap-2 min-w-[140px] bg-[#A7B3AC] text-[#111111] hover:bg-[#A7B3AC]/90 font-bold">
                                        {saving ? 'Saving...' : <><Save className="h-4 w-4" /> Save Changes</>}
                                    </Button>
                                </div>
                            </form>
                        </Form>
                    </div>
                </div>
            </main>

            <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
                <AlertDialogContent className="bg-[#1a1a1a] border-[#333333]">
                    <AlertDialogHeader>
                        <AlertDialogTitle className="text-[#F3FFD4]">Are you sure you want to delete this agent?</AlertDialogTitle>
                        <AlertDialogDescription className="text-[#A7A7A7]">This action cannot be undone. This will permanently delete the agent.</AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel disabled={deletingAgent} className="bg-transparent text-[#A7A7A7] border-[#333333] hover:bg-[#333333]">Cancel</AlertDialogCancel>
                        <AlertDialogAction onClick={handleDeleteAgent} className="bg-destructive hover:bg-destructive/90" disabled={deletingAgent}>
                            {deletingAgent ? "Deleting..." : "Delete"}
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </div>
    );
}