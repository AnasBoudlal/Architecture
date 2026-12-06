import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { userApi } from '../api/userApi';
import { toast } from 'sonner';
import axios from 'axios';
import { LiquidGlass } from '@/components/ui/liquid-glass';

export function CreateUserForm() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const queryClient = useQueryClient();

  const mutation = useMutation({
    mutationFn: userApi.createUser,
    onSuccess: () => {
      toast.success('User created successfully!');
      setName('');
      setEmail('');
      queryClient.invalidateQueries({ queryKey: ['users'] });
    },
    onError: (error: unknown) => {
      const message = axios.isAxiosError(error)
        ? (error.response?.data as { message?: string })?.message ?? 'Failed to create user'
        : 'Failed to create user';
      toast.error(message);
    }
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name || !email) return;
    mutation.mutate({ name, email });
  };

  return (
    <LiquidGlass variant="panel" radius={24} className="rounded-3xl mb-8">
      <form onSubmit={handleSubmit} className="p-6">
      <h3 className="text-lg font-semibold text-foreground mb-4">Add New User</h3>
      <div className="grid grid-cols-1 gap-y-6 gap-x-4 sm:grid-cols-6">
        <div className="sm:col-span-3">
          <label htmlFor="name" className="block text-sm font-medium text-foreground/80">
            Name
          </label>
          <div className="mt-1">
            <input
              type="text"
              name="name"
              id="name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="liquid-input block w-full sm:text-sm rounded-xl px-3 py-2 text-foreground"
              placeholder="Jane Doe"
              required
            />
          </div>
        </div>

        <div className="sm:col-span-3">
          <label htmlFor="email" className="block text-sm font-medium text-foreground/80">
            Email address
          </label>
          <div className="mt-1">
            <input
              id="email"
              name="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="liquid-input block w-full sm:text-sm rounded-xl px-3 py-2 text-foreground"
              placeholder="jane@example.com"
              required
            />
          </div>
        </div>
      </div>
      <div className="mt-5">
        <button
          type="submit"
          disabled={mutation.isPending}
          className="inline-flex items-center px-5 py-2.5 border border-transparent text-sm font-medium rounded-xl shadow-md text-white bg-black/90 hover:bg-black disabled:opacity-50 transition-all"
        >
          {mutation.isPending ? 'Saving...' : 'Save User'}
        </button>
      </div>
    </form>
    </LiquidGlass>
  );
}
