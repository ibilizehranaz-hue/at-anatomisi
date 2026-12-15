function plot_horse_data_v3(Data,realign_traj_to_leg)

purple = [155 0 160]/255;
blue = [3 60 191]/255;


%inputs: Data (which is the custom data struct created by "extract solution data"
%realign_traj_to_LHIC = 'no' or '[leg], eg. 'hind_left'. If yes, the trajectory is realigned
%to the Initial Contact of the specified leg

%% Check if we want to realign the timebase, and if so, realign the timebase

if ~exist('realign_traj_to_leg','var')
    realign_traj_to_leg = 'no';

end

n_times = length(Data.time);
gaitcycle = [0:100/(n_times-1):100];



if ~strcmp(realign_traj_to_leg,'no')  % if realign is not no (so if we want to realign)

    
    LH_ind = find(strcmp(Data.legorder,realign_traj_to_leg));
    
    if Data.intersections(1,LH_ind) == 0;  %% if stance phase is in the middle of the timeseries
        ind_IC = find(Data.intersections(:,LH_ind)==1,1);
    elseif (Data.intersections(1,LH_ind) == 1 & Data.intersections(end,LH_ind) == 1)  %if stance phase has already started at the start of the simulation
            
        ind_swing = find(Data.intersections(:,LH_ind)==0);
        ind_IC = ind_swing(end) +1;

    else %if stance phase starts at the start of the simulation
        ind_IC = 1;

    end
    
    if ind_IC == 1

        ind_times = [1:1:n_times];

    else
        ind_times = [ind_IC:n_times 1:(ind_IC-1)];             %timebase realigned to LHIC
    
    end

else
    ind_times = [1:1:n_times];   %if we're not realigning, timebase is original timebase
end
%% kinematic states
figure;
i_val = find(contains(Data.stateHeaders,'value')&~contains(Data.stateHeaders,'angle_l')&~contains(Data.stateHeaders,'flexion_l'));
i_sp = find(contains(Data.stateHeaders,'speed')&~contains(Data.stateHeaders,'angle_l')&~contains(Data.stateHeaders,'flexion_l'));

n = length(i_val);

if n>= 8
    t = tiledlayout(round(n/2),4,"TileSpacing","tight");

else
    t = tiledlayout(n,2,"TileSpacing","tight");
end

type = strrep(Data.type,'_',' ');
title(t,{type;'Kinematic states and bounds'})



for c = 1:n
    % value
    nexttile()
    
    
    state_name = replace(Data.stateHeaders{i_val(c)},'_',' ');
    
    ind = i_val(c);
    state = Data.states(ind_times,ind);
    
    if ~contains(state_name, 'rotation')
    ind_bound = find(strcmp(Data.coordinatebounds.names,erase(state_name,{' value';' speed';' r'})));
    
    else
        
    ind_bound = find(strcmp(Data.coordinatebounds.names,erase(state_name,{' value';' speed';})));
    end
    
    
    
    bounds = Data.coordinatebounds.values(ind_bound,:);
    
    if ~contains(state_name,{'tx';'ty';'tz'})
        state = rad2deg(state);
        bounds = rad2deg(bounds);
    end
    
    if (contains(state_name,'tx')&~strcmp(realign_traj_to_leg,'no'))
        tx_end = Data.states(end,ind);
        tx_start = Data.states(1,ind);


        %%% get the indices of start and endpoint of the simulation in the
        %%% realigned timebase
        ind_realigned_tx_end = find(tx_end == state);
        ind_realigned_tx_start = find(tx_start == state);
        
         distance_travelled = tx_end-tx_start; %  end - start distance


        state = [state(1:ind_realigned_tx_end,:); state(ind_realigned_tx_end+1:end,:)+distance_travelled];
        state = state-state(1); %realign so it starts at 0 m
    end
    state_name;

    yline(bounds)
    hold on
    plot(gaitcycle,state)
    
    ylim(bounds+ diff(bounds)*[-0.05 0.05])
    
    if contains(state_name,{'tx';'ty';'tz'})
        ylabel 'm'
    else 
        ylabel 'deg'
    end

    title(state_name)

    % speed
    nexttile()
        
    state_name = replace(Data.stateHeaders{i_sp(c)},'_',' ');
    
    ind = i_sp(c);
    state = Data.states(ind_times,ind);
    bounds = Data.coordinatebounds.speeds(ind_bound,:);
    
    if ~contains(state_name,{'tx';'ty';'tz'})
        state = rad2deg(state);
        bounds = rad2deg(bounds);
    end
    
    
    yline(bounds)
    hold on
    plot(gaitcycle,state)
    
    ylim(bounds+ diff(bounds)*[-0.05 0.05])
    
    if contains(state_name,{'tx';'ty';'tz'})
        ylabel 'm s^{-1}'
    else 
        ylabel 'deg s^{-1}'
    end

    title(state_name)

end


%% muscle fiber lengths

ind = find(contains(Data.fiberHeaders,'normalized_fiber_length')&contains(Data.fiberHeaders,'_r_'));



figure;
t = tiledlayout(2,2,'TileSpacing','tight');

title(t,{type;'Normalized fiber lengths'})

dattype = 'normalized fiber length';
legentry = erase(replace(Data.fiberHeaders(ind),'_',' '),dattype);

intervals = [round(length(legentry)/4) round(length(legentry)/2) round(3*length(legentry)/4) ];


nexttile()
plot(gaitcycle,Data.fiber(ind_times,ind(1:intervals(1))))
ylabel(dattype)
legend(legentry(1:intervals(1)))


nexttile()
plot(gaitcycle,Data.fiber(ind_times,ind(intervals(1)+1:intervals(2))))
ylabel(dattype)
legend(legentry(intervals(1)+1:intervals(2)))

nexttile()
plot(gaitcycle,Data.fiber(ind_times,ind(intervals(2)+1:intervals(3))))
ylabel(dattype)
legend(legentry(intervals(2)+1:intervals(3)))
xlabel('Gait cycle (in %)')

nexttile()
plot(gaitcycle,Data.fiber(ind_times,ind(intervals(3)+1:end)))
ylabel(dattype)
legend(legentry(intervals(3)+1:end))
xlabel('Gait cycle (in %)')

%% activation

ind = find(contains(Data.fiberHeaders,'activation')&contains(Data.fiberHeaders,'_r_'));

figure;
t = tiledlayout(2,2,'TileSpacing','tight');

title(t,{type;'Activations'})

dattype = 'activation';
legentry = erase(replace(Data.fiberHeaders(ind),'_',' '),dattype);

intervals = [round(length(legentry)/4) round(length(legentry)/2) round(3*length(legentry)/4) ];

nexttile()
plot(gaitcycle,Data.fiber(ind_times,ind(1:intervals(1))))
ylabel(dattype)
legend(legentry(1:intervals(1)))


nexttile()
plot(gaitcycle,Data.fiber(ind_times,ind(intervals(1)+1:intervals(2))))
ylabel(dattype)
legend(legentry(intervals(1)+1:intervals(2)))

nexttile()
plot(gaitcycle,Data.fiber(ind_times,ind(intervals(2)+1:intervals(3))))
ylabel(dattype)
legend(legentry(intervals(2)+1:intervals(3)))
xlabel('Gait cycle (in %)')

nexttile()
plot(gaitcycle,Data.fiber(ind_times,ind(intervals(3)+1:end)))
ylabel(dattype)
legend(legentry(intervals(3)+1:end))
xlabel('Gait cycle (in %)')

%% ground reaction forces
figure;
t = tiledlayout(2,2,'TileSpacing','tight');

title(t,{type;'Ground reaction forces'})

GRFS{1} = Data.GRF_foreleft(ind_times,:);
GRFS{2} = Data.GRF_foreright(ind_times,:);
GRFS{3} = Data.GRF_hindleft(ind_times,:);
GRFS{4} = Data.GRF_hindright(ind_times,:);

neworder = [2 1 4 3];
legplotorder = Data.legorder(neworder);


for l = 1:length(legplotorder)

nexttile
plot(gaitcycle,GRFS{l}/(Data.body_mass*9.81))
hold on
plot(gaitcycle,Data.intersections(ind_times,neworder(l)))
title(replace(legplotorder(l),'_',' '))
ylabel('GRF (in bodyweight)')

if l >= 3
    xlabel('Gait cycle (in %)')
end
end


%% Footfall pattern
ff_fig = figure;

title({type;'Footfall patterns'})

footfallorder = [4 2 1 3]; %vertical order of legs
footfallplotorder = Data.legorder(footfallorder);

for l =  1:length(footfallorder)

    leg = footfallorder(l);

    ind_int = find(Data.intersections(ind_times,leg)==1); %array of normalized times when foot is in contact with the ground

    if (mean(diff(ind_int)) == 1) %if it doesn't cross the 0 or 100%
        XCoors = [gaitcycle(ind_int(1)) gaitcycle(ind_int(end))];
        XCoors = [XCoors flip(XCoors)];

        [rows,cols] = size(XCoors);
        Ycoors = ones(rows,cols);
        yscale = 0.45;
        Ycoors = yscale *[-1*Ycoors(1:end/2) Ycoors(end/2+1 :end)];
        patch('XData',XCoors,'YData',Ycoors - l,'Facecolor',purple,'edgecolor','none')
    else  %if it crosses 0 or 100%
        

        split_ind = find(diff(ind_int) ~= 1);

        XCoors = [gaitcycle(ind_int(1)) gaitcycle(ind_int(split_ind))];
        XCoors = [XCoors flip(XCoors)];

        [rows,cols] = size(XCoors);
        Ycoors = ones(rows,cols);
        yscale = 0.45;
        Ycoors = yscale *[-1*Ycoors(1:end/2) Ycoors(end/2+1 :end)];
        patch('XData',XCoors,'YData',Ycoors - l,'Facecolor',purple,'edgecolor','none')

        XCoors = [gaitcycle(ind_int(split_ind+1)) gaitcycle(ind_int(end))];
        XCoors = [XCoors flip(XCoors)];

        [rows,cols] = size(XCoors);
        Ycoors = ones(rows,cols);
        yscale = 0.45;
        Ycoors = yscale *[-1*Ycoors(1:end/2) Ycoors(end/2+1 :end)];
        patch('XData',XCoors,'YData',Ycoors - l,'Facecolor',purple,'edgecolor','none')
    end

   


    

end

xlim([0 100])

yticks([-4:-1])
yticklabels(flip(strrep(footfallplotorder,'_',' ')));
yticklabels({'Right hind';'Right fore';'Left fore';'Left hind'})
ax = gca(ff_fig);

xlabel('Gait cycle (in %)')
ax.YAxis.TickLength = [0 0];



