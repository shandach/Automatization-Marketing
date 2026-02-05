import { useState, useEffect } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { X } from 'lucide-react';
import { campaignsApi } from '../api';

interface Campaign {
    id: number;
    name: string;
    description: string | null;
    status: string;
    start_date: string | null;
    end_date: string | null;
}

interface CampaignModalProps {
    campaign?: Campaign;
    onClose: () => void;
}

export default function CampaignModal({ campaign, onClose }: CampaignModalProps) {
    const queryClient = useQueryClient();
    const [name, setName] = useState('');
    const [description, setDescription] = useState('');
    const [startDate, setStartDate] = useState('');
    const [endDate, setEndDate] = useState('');

    useEffect(() => {
        if (campaign) {
            setName(campaign.name);
            setDescription(campaign.description || '');
            setStartDate(campaign.start_date ? campaign.start_date.split('T')[0] : '');
            setEndDate(campaign.end_date ? campaign.end_date.split('T')[0] : '');
        }
    }, [campaign]);

    const mutation = useMutation({
        mutationFn: (data: { name: string; description?: string; start_date?: string; end_date?: string }) => {
            if (campaign) {
                // For update, we need to handle status as well if required by API type, 
                // but checking api definition, update takes Partial.
                // However, let's look at api definition again:
                // update: (id: number, data: Partial<{ name: string; description: string; status: string; start_date: string; end_date: string }>)
                return campaignsApi.update(campaign.id, data as any);
            } else {
                return campaignsApi.create(data);
            }
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['campaigns'] });
            onClose();
        },
    });

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        mutation.mutate({
            name,
            description: description || undefined,
            start_date: startDate || undefined,
            end_date: endDate || undefined,
        });
    };

    const isEdit = !!campaign;

    return (
        <div className="modal-overlay" onClick={onClose}>
            <div className="modal" onClick={(e) => e.stopPropagation()}>
                <div className="modal-header">
                    <h2>{isEdit ? 'Редактировать кампанию' : 'Новая кампания'}</h2>
                    <button className="icon-btn" onClick={onClose}>
                        <X size={20} />
                    </button>
                </div>

                <form onSubmit={handleSubmit}>
                    <div className="form-group">
                        <label className="form-label">Название</label>
                        <input
                            type="text"
                            className="form-input"
                            value={name}
                            onChange={(e) => setName(e.target.value)}
                            placeholder="Название кампании"
                            required
                        />
                    </div>

                    <div className="form-group">
                        <label className="form-label">Описание</label>
                        <textarea
                            className="form-input"
                            rows={3}
                            value={description}
                            onChange={(e) => setDescription(e.target.value)}
                            placeholder="Описание кампании..."
                        />
                    </div>

                    <div className="form-row">
                        <div className="form-group">
                            <label className="form-label">Дата начала</label>
                            <input
                                type="date"
                                className="form-input"
                                value={startDate}
                                onChange={(e) => setStartDate(e.target.value)}
                            />
                        </div>
                        <div className="form-group">
                            <label className="form-label">Дата окончания</label>
                            <input
                                type="date"
                                className="form-input"
                                value={endDate}
                                onChange={(e) => setEndDate(e.target.value)}
                            />
                        </div>
                    </div>

                    <div className="modal-actions">
                        <button type="button" className="btn btn-secondary" onClick={onClose}>
                            Отмена
                        </button>
                        <button
                            type="submit"
                            className="btn btn-primary"
                            disabled={mutation.isPending}
                        >
                            {mutation.isPending
                                ? (isEdit ? 'Сохранение...' : 'Создание...')
                                : (isEdit ? 'Сохранить' : 'Создать')}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}
