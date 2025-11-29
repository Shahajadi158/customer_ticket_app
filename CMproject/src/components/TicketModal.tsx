import { useState, useEffect } from 'react';
import { supabase, Ticket, TicketNote, Profile } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { X, Send, Clock, User, AlertCircle } from 'lucide-react';

type TicketModalProps = {
  ticket: Ticket;
  agents?: Profile[];
  onClose: () => void;
  onUpdate: () => void;
};

export default function TicketModal({ ticket, agents, onClose, onUpdate }: TicketModalProps) {
  const { user, profile } = useAuth();
  const [notes, setNotes] = useState<TicketNote[]>([]);
  const [newNote, setNewNote] = useState('');
  const [isInternal, setIsInternal] = useState(false);
  const [status, setStatus] = useState(ticket.status);
  const [assignedAgentId, setAssignedAgentId] = useState(ticket.assigned_agent_id || '');
  const [loading, setLoading] = useState(false);
  const [loadingNotes, setLoadingNotes] = useState(true);

  const isAdmin = profile?.role === 'admin';

  useEffect(() => {
    loadNotes();
  }, [ticket.id]);

  const loadNotes = async () => {
    setLoadingNotes(true);
    const { data, error } = await supabase
      .from('ticket_notes')
      .select('*, author:profiles!ticket_notes_author_id_fkey(full_name, role)')
      .eq('ticket_id', ticket.id)
      .order('created_at', { ascending: true });

    if (!error && data) {
      setNotes(data);
    }
    setLoadingNotes(false);
  };

  const handleAddNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newNote.trim()) return;

    setLoading(true);
    try {
      const { error } = await supabase
        .from('ticket_notes')
        .insert({
          ticket_id: ticket.id,
          author_id: user.id,
          content: newNote,
          is_internal: isAdmin ? isInternal : false,
        });

      if (error) throw error;

      setNewNote('');
      setIsInternal(false);
      await loadNotes();
      onUpdate();
    } catch (err) {
      console.error('Failed to add note:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleUpdate = async () => {
    if (!isAdmin) return;
    
    setLoading(true);
    try {
      const updateData = { status };
      if (assignedAgentId) {
        updateData.assigned_agent_id = assignedAgentId;
      }

      const { error } = await supabase
        .from('tickets')
        .update(updateData)
        .eq('id', ticket.id);

      if (error) throw error;

      onUpdate();
    } catch (err) {
      console.error('Failed to update ticket:', err);
    } finally {
      setLoading(false);
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'Open': return 'bg-blue-100 text-blue-800';
      case 'In Progress': return 'bg-yellow-100 text-yellow-800';
      case 'Resolved': return 'bg-green-100 text-green-800';
      case 'Closed': return 'bg-gray-100 text-gray-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case 'Critical': return 'bg-red-100 text-red-800';
      case 'High': return 'bg-orange-100 text-orange-800';
      case 'Medium': return 'bg-blue-100 text-blue-800';
      case 'Low': return 'bg-gray-100 text-gray-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
      <div className="bg-white rounded-lg shadow-lg w-full max-w-4xl max-h-[90vh] overflow-hidden flex flex-col">
        <div className="bg-white border-b border-gray-200 px-6 py-4 flex justify-between items-start">
          <div className="flex-1">
            <div className="flex items-center space-x-3 mb-2">
              <span className="text-sm font-mono text-gray-500">{ticket.ticket_number}</span>
              <span className={`px-3 py-1 rounded-full text-xs font-medium ${getStatusColor(ticket.status)}`}>
                {ticket.status}
              </span>
              <span className={`px-3 py-1 rounded-full text-xs font-medium ${getPriorityColor(ticket.priority)}`}>
                {ticket.priority}
              </span>
              <span className="bg-gray-100 px-3 py-1 rounded-full text-xs font-medium text-gray-700">
                {ticket.category}
              </span>
            </div>
            <h2 className="text-2xl font-bold text-gray-900 mb-2">{ticket.title}</h2>
            {isAdmin && (
              <p className="text-sm text-gray-600">
                Customer: {ticket.customer?.full_name} ({ticket.customer?.email})
              </p>
            )}
          </div>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 transition ml-4"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto">
          <div className={`grid ${isAdmin ? 'grid-cols-3' : 'grid-cols-1'} gap-6 p-6`}>
            <div className={`${isAdmin ? 'col-span-2' : ''} space-y-6`}>
              <div className="bg-gray-50 rounded-lg p-4">
                <h3 className="text-sm font-medium text-gray-700 mb-2">Description</h3>
                <p className="text-gray-900 whitespace-pre-wrap">{ticket.description}</p>
              </div>

              <div className="flex items-center space-x-4 text-sm text-gray-600">
                <div className="flex items-center space-x-2">
                  <Clock className="w-4 h-4" />
                  <span>Created: {new Date(ticket.created_at).toLocaleString()}</span>
                </div>
                {ticket.assigned_agent && (
                  <div className="flex items-center space-x-2">
                    <User className="w-4 h-4" />
                    <span>Assigned to: {ticket.assigned_agent.full_name}</span>
                  </div>
                )}
              </div>

              <div>
                <h3 className="text-lg font-semibold text-gray-900 mb-4">Messages</h3>
                {loadingNotes ? (
                  <div className="text-center py-8">
                    <p className="text-gray-600">Loading...</p>
                  </div>
                ) : notes.length === 0 ? (
                  <p className="text-gray-500 text-center py-8">No messages yet.</p>
                ) : (
                  <div className="space-y-4">
                    {notes.map((note) => (
                      <div
                        key={note.id}
                        className={`rounded-lg p-4 ${
                          note.is_internal && isAdmin
                            ? 'bg-yellow-50 border-2 border-yellow-200'
                            : note.author?.role === 'admin'
                            ? 'bg-blue-50'
                            : 'bg-gray-50'
                        }`}
                      >
                        <div className="flex justify-between items-start mb-2">
                          <div className="flex items-center space-x-2">
                            <span className="font-medium text-gray-900">{note.author?.full_name}</span>
                            {note.author?.role === 'admin' && (
                              <span className="bg-blue-600 text-white text-xs px-2 py-0.5 rounded">
                                {isAdmin ? 'Admin' : 'Support'}
                              </span>
                            )}
                            {note.is_internal && isAdmin && (
                              <span className="bg-yellow-600 text-white text-xs px-2 py-0.5 rounded flex items-center space-x-1">
                                <AlertCircle className="w-3 h-3" />
                                <span>Internal</span>
                              </span>
                            )}
                          </div>
                          <span className="text-xs text-gray-500">
                            {new Date(note.created_at).toLocaleString()}
                          </span>
                        </div>
                        <p className="text-gray-700 whitespace-pre-wrap">{note.content}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {isAdmin && (
              <div className="space-y-6">
                <div className="bg-gray-50 rounded-lg p-4">
                  <h3 className="text-sm font-medium text-gray-700 mb-4">Manage Ticket</h3>
                  <div className="space-y-4">
                    <div>
                      <label className="block text-xs font-medium text-gray-700 mb-2">
                        Status
                      </label>
                      <select
                        value={status}
                        onChange={(e) => setStatus(e.target.value)}
                        className="w-full px-3 py-2 rounded-lg border border-gray-300 text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                      >
                        <option value="Open">Open</option>
                        <option value="In Progress">In Progress</option>
                        <option value="Resolved">Resolved</option>
                        <option value="Closed">Closed</option>
                      </select>
                    </div>

                    {agents && (
                      <div>
                        <label className="block text-xs font-medium text-gray-700 mb-2">
                          Assign Agent
                        </label>
                        <select
                          value={assignedAgentId}
                          onChange={(e) => setAssignedAgentId(e.target.value)}
                          className="w-full px-3 py-2 rounded-lg border border-gray-300 text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                        >
                          <option value="">Unassigned</option>
                          {agents.map((agent) => (
                            <option key={agent.id} value={agent.id}>
                              {agent.full_name}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}

                    <button
                      onClick={handleUpdate}
                      disabled={loading}
                      className="w-full bg-blue-600 hover:bg-blue-700 text-white py-2 rounded-lg transition font-medium disabled:opacity-50"
                    >
                      Update Ticket
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="border-t border-gray-200 p-4 bg-white">
          <form onSubmit={handleAddNote} className="space-y-3">
            {isAdmin && (
              <div className="flex items-center space-x-2">
                <input
                  type="checkbox"
                  id="internal"
                  checked={isInternal}
                  onChange={(e) => setIsInternal(e.target.checked)}
                  className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                />
                <label htmlFor="internal" className="text-sm text-gray-700 flex items-center space-x-1">
                  <AlertCircle className="w-4 h-4 text-yellow-600" />
                  <span>Internal note</span>
                </label>
              </div>
            )}
            <div className="flex space-x-3">
              <input
                type="text"
                value={newNote}
                onChange={(e) => setNewNote(e.target.value)}
                placeholder="Type your message..."
                className="flex-1 px-4 py-3 rounded-lg border border-gray-300 focus:ring-2 focus:ring-blue-500 focus:border-transparent transition"
                disabled={loading}
              />
              <button
                type="submit"
                disabled={loading || !newNote.trim()}
                className="bg-blue-600 hover:bg-blue-700 text-white px-6 py-3 rounded-lg transition font-medium disabled:opacity-50 disabled:cursor-not-allowed flex items-center space-x-2"
              >
                <Send className="w-4 h-4" />
                <span>Send</span>
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
